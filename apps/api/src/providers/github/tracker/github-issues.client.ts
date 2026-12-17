import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { raise } from '../../../common/assert';
import { TicketTracker } from '../../../connectors/trackers/ticket-tracker.port';
import {
  TRACKER_MAX_EPICS,
  TRACKER_MAX_TICKETS,
} from '../../../connectors/trackers/trackers.constants';
import type {
  SiteRef,
  TrackerComment,
  TrackerCommentsHeard,
  TrackerEpicSearch,
  TrackerSearch,
  TrackerSearchAnswer,
  TrackerTicketDetail,
  TrackerRepositoryRef,
  TrackerTicketRef,
} from '../../../connectors/trackers/trackers.interface';
import type {
  TrackerKind,
  TicketUrlTemplate,
  TrackerAccount,
  TrackerEpic,
  TrackerTicket,
} from '../../../connectors/trackers/trackers.types';
import { HeardCommentsUtils } from '../../../connectors/vendors/utils/heard-comments.utils';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import {
  GITHUB_CONNECTOR_KEY,
  GITHUB_REFUSED_STATUSES,
  GITHUB_SITE_URL,
} from '../github.constants';
import type { GitHubErrorKind, GitHubQuery } from '../github.interface';
import { GitHubFailureUtils } from '../utils/github-failure.utils';
import { GitHubApiUtils } from '../utils/github-api.utils';
import { GitHubAudienceUtils } from '../utils/github-audience.utils';
import {
  ISSUES_VIEWER_QUERY,
  ISSUE_COMMENTS_QUERY,
  ISSUE_QUERY,
  ISSUE_SEARCH_QUERY,
  MILESTONES_QUERY,
} from './github-issues-queries.constants';
import {
  GITHUB_ISSUE_KEY,
  GITHUB_ISSUE_PAGE,
  GITHUB_ISSUE_URL,
  GITHUB_KEY_EXAMPLE,
  GITHUB_LATEST_COMMENTS,
  GITHUB_REPOSITORY,
  GITHUB_REPOSITORY_EXAMPLE,
  GITHUB_TRACKER_KIND,
} from './github-issues.constants';
import { GitHubIssuesError } from './github-issues.errors';
import { GitHubIssuesMapper } from './github-issues.mapper';
import type { GitHubIssueSearchRead } from './github-issues.interface';
import type {
  ActiveMilestones,
  GitHubIssueDetailPayload,
  GitHubIssuePayload,
} from './github-issues.types';
import {
  commentsDataSchema,
  issueDataSchema,
  milestonesDataSchema,
  searchDataSchema,
  viewerDataSchema,
} from './github-issues.validators';
import { GitHubIssueKeyUtils } from './utils/github-issue-key.utils';
import { GitHubIssueSearchUtils } from './utils/github-issue-search.utils';
import { GitHubMilestonesUtils } from './utils/github-milestones.utils';

// The TicketTracker of GitHub Issues (D129), read-only, with the member's one GitHub token:
// a project's tickets are the issues of its Issues repository, with its label, read
// through GitHub's search, the most recently updated first. An issue's key is owner/repo#12;
// open and assigned it is in progress; with sub-issues it is an epic; its milestone its
// sprint, the open one due the soonest the active one. The agents write the issues through
// GitHub's MCP server, never through this adapter. A member reads one owner's repositories.
@Injectable()
export class GitHubIssuesClient extends TicketTracker {
  readonly kind: TrackerKind = GITHUB_TRACKER_KIND;
  readonly keyExample = GITHUB_KEY_EXAMPLE;
  readonly projectKeyPattern = GITHUB_REPOSITORY;
  readonly projectKeyExample = GITHUB_REPOSITORY_EXAMPLE;
  override readonly refusedStatuses = GITHUB_REFUSED_STATUSES;
  // Its failures are the tracker's.
  private readonly errors: GitHubErrorKind = {
    of: (message, status) => new GitHubIssuesError(message, status),
  };

  constructor(
    private readonly graphql: GitHubApiUtils,
    private readonly mapper: GitHubIssuesMapper,
    private readonly keys: GitHubIssueKeyUtils,
    private readonly searches: GitHubIssueSearchUtils,
    private readonly milestones: GitHubMilestonesUtils,
    private readonly failures: GitHubFailureUtils,
    private readonly heard: HeardCommentsUtils,
    private readonly audience: GitHubAudienceUtils,
  ) {
    super();
  }

  // The issues of each source, one search each, until TRACKER_MAX_TICKETS were read; the queries sent
  // are said one per line. A source whose search GitHub refuses (a repository it does not show the
  // token) is unread, and the others are listed; every search refused is the site's failure — the
  // token refused, the rate limit reached —, the first one's.
  async ticketsOf(
    owner: OwnerRef,
    { sources, includeDone }: TrackerSearch,
  ): Promise<TrackerSearchAnswer> {
    const queries = sources.map((source) =>
      this.searches.ticketsQueryOf(
        { repository: source.projectKey, label: source.label },
        includeDone,
      ),
    );
    let issues: GitHubIssuePayload[] = [];
    let truncated = false;
    let outcomes: PromiseSettledResult<GitHubIssueSearchRead>[] = [];
    for (const query of queries) {
      const [outcome] = await Promise.allSettled([
        this.search(owner, query, TRACKER_MAX_TICKETS - issues.length),
      ]);
      outcomes = outcomes.concat(outcome);
      issues = issues.concat(outcome.status === 'fulfilled' ? outcome.value.issues : []);
      truncated = truncated || (outcome.status === 'fulfilled' && outcome.value.truncated);
    }
    const refused = outcomes.filter(
      (outcome): outcome is PromiseRejectedResult => outcome.status === 'rejected',
    );
    if (refused.length > 0 && refused.length === outcomes.length) {
      throw refused[0].reason;
    }
    const unread = sources
      .filter((_source, index) => outcomes[index]?.status === 'rejected')
      .map((source) => source.projectKey);
    const active = await this.activeMilestonesOf(
      owner,
      sources.map((source) => source.projectKey).filter((key) => !unread.includes(key)),
    );
    return {
      query: queries.join('\n'),
      tickets: issues.map((issue) =>
        this.mapper.toTicket(issue, active.get(issue.repository.nameWithOwner) ?? null),
      ),
      truncated,
      unread,
    };
  }

  // The repository a project works on, when its Tickets name none: its own issues, on GitHub only.
  override defaultProjectKeyOf({ codeHost, codeHostRepo }: TrackerRepositoryRef): string | null {
    return codeHost === GITHUB_CONNECTOR_KEY && GITHUB_REPOSITORY.test(codeHostRepo ?? '')
      ? codeHostRepo
      : null;
  }

  // The open issues with sub-issues of the repositories, the most recently updated first.
  // No repository of GitHub's shape is no search: one without a repo: qualifier would read every
  // repository on GitHub.
  async epicsOf(owner: OwnerRef, { projectKeys, text }: TrackerEpicSearch): Promise<TrackerEpic[]> {
    const repositories = projectKeys.filter((key) => GITHUB_REPOSITORY.test(key));
    if (repositories.length === 0) {
      return [];
    }
    const { search } = await this.read(
      owner,
      {
        query: ISSUE_SEARCH_QUERY,
        variables: {
          q: this.searches.epicsQueryOf(repositories, text),
          first: GITHUB_ISSUE_PAGE,
          after: null,
        },
      },
      searchDataSchema,
    );
    return search.nodes
      .filter((issue): issue is GitHubIssuePayload => (issue?.subIssuesSummary?.total ?? 0) > 0)
      .slice(0, TRACKER_MAX_EPICS)
      .map((issue) => this.mapper.toEpic(issue));
  }

  async ticket(owner: OwnerRef, { key }: TrackerTicketRef): Promise<TrackerTicket> {
    return (await this.ticketDetail(owner, { key, siteUrl: '' })).ticket;
  }

  async ticketDetail(owner: OwnerRef, { key }: TrackerTicketRef): Promise<TrackerTicketDetail> {
    const parts = this.keys.partsOf(key);
    const { repository } = await this.read(
      owner,
      {
        query: ISSUE_QUERY,
        variables: { owner: parts.owner, name: parts.name, number: parts.number },
      },
      issueDataSchema,
    );
    const issue: GitHubIssueDetailPayload =
      repository?.issue ?? raise(this.failures.notShown(this.errors, `the issue ${key}`));
    return this.mapper.toTicketDetail(
      issue,
      this.milestones.activeOf(repository?.milestones.nodes ?? []),
    );
  }

  // The newest comments, newest first.
  async latestComments(owner: OwnerRef, { key }: TrackerTicketRef): Promise<TrackerComment[]> {
    const parts = this.keys.partsOf(key);
    const { repository } = await this.read(
      owner,
      {
        query: ISSUE_COMMENTS_QUERY,
        variables: {
          owner: parts.owner,
          name: parts.name,
          number: parts.number,
          last: GITHUB_LATEST_COMMENTS,
        },
      },
      commentsDataSchema,
    );
    const issue =
      repository?.issue ?? raise(this.failures.notShown(this.errors, `the issue ${key}`));
    return issue.comments.nodes.map((comment) => this.mapper.toComment(comment)).reverse();
  }

  // Everyone's in a private repository; in one anyone sees, those of who may write in it.
  override async heardAmong(
    owner: OwnerRef,
    { key, comments }: TrackerCommentsHeard,
  ): Promise<TrackerComment[]> {
    const repository = this.keys.partsOf(key);
    return this.heard.of({
      comments,
      authorOf: ({ author }) => author,
      isPublic: () => this.audience.isPublic(owner, repository, this.errors),
      mayWrite: (login) => this.audience.mayWrite(owner, repository, login, this.errors),
    });
  }

  // The token's account: "me" in the filters of the dashboard.
  async myself(owner: OwnerRef, _site: SiteRef): Promise<TrackerAccount> {
    const { viewer } = await this.read(
      owner,
      { query: ISSUES_VIEWER_QUERY, variables: {} },
      viewerDataSchema,
    );
    return this.mapper.toAccount(viewer);
  }

  // The test of the GitHub connector: the token's account (a member has one).
  async checkAccess(owner: OwnerRef, _connectorKey: string): Promise<string> {
    const me = await this.myself(owner, { siteUrl: '' });
    return `Can read GitHub's issues as ${me.name}`;
  }

  branchSegmentOf(key: string): string {
    return this.keys.branchSegmentOf(key);
  }

  // An issue's page is github.com/<owner>/<repo>/issues/<number>, whatever the API's URL.
  ticketUrlTemplate(_siteUrl: string): TicketUrlTemplate {
    return {
      template: `${GITHUB_SITE_URL}/${GITHUB_ISSUE_URL}`,
      keyPattern: GITHUB_ISSUE_KEY.source,
    };
  }

  // The issues of one search, page after page, at most `limit`. Truncated when GitHub has a page more,
  // or the last one read held more than the limit left room for — a search the limit left no room for
  // at all is not sent, and says so too.
  private async search(owner: OwnerRef, q: string, limit: number): Promise<GitHubIssueSearchRead> {
    let issues: GitHubIssuePayload[] = [];
    let after: string | null = null;
    let more = true;
    while (more && issues.length < limit) {
      const { search }: z.infer<typeof searchDataSchema> = await this.read(
        owner,
        { query: ISSUE_SEARCH_QUERY, variables: { q, first: GITHUB_ISSUE_PAGE, after } },
        searchDataSchema,
      );
      issues = issues.concat(
        search.nodes.filter((issue): issue is GitHubIssuePayload => issue !== null),
      );
      after = search.pageInfo.hasNextPage ? (search.pageInfo.endCursor ?? null) : null;
      more = after !== null;
    }
    return { issues: issues.slice(0, limit), truncated: more || issues.length > limit };
  }

  // The active milestone of each repository, one query each.
  private async activeMilestonesOf(
    owner: OwnerRef,
    repositories: readonly string[],
  ): Promise<ActiveMilestones> {
    const active = new Map<string, number | null>();
    for (const repository of new Set(repositories)) {
      const parts = this.searches.partsOf(repository);
      const { repository: read } = await this.read(
        owner,
        { query: MILESTONES_QUERY, variables: { owner: parts.owner, name: parts.name } },
        milestonesDataSchema,
      );
      active.set(repository, this.milestones.activeOf(read?.milestones.nodes ?? []));
    }
    return active;
  }

  // The data of a query that must be answered whole, refused as the tracker's.
  private read<T extends z.ZodType>(
    owner: OwnerRef,
    query: GitHubQuery,
    schema: T,
  ): Promise<z.infer<T>> {
    return this.graphql.read(owner, query, schema, this.errors);
  }
}
