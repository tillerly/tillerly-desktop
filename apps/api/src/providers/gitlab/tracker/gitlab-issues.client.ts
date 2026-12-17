import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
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
  TrackerRepositoryRef,
  TrackerSearch,
  TrackerSearchAnswer,
  TrackerTicketDetail,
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
  GITLAB_CONNECTOR_KEY,
  GITLAB_FIRST_PAGE,
  GITLAB_REFUSED_STATUSES,
  GITLAB_SITE_URL,
} from '../gitlab.constants';
import type { GitLabErrorKind, GitLabPage } from '../gitlab.interface';
import { GitLabApiUtils } from '../utils/gitlab-api.utils';
import { GitLabAudienceUtils } from '../utils/gitlab-audience.utils';
import { GitLabReadsUtils } from '../utils/gitlab-reads.utils';
import {
  GITLAB_EPICS_QUERY,
  GITLAB_ISSUE_KEY,
  GITLAB_ISSUE_URL,
  GITLAB_KEY_EXAMPLE,
  GITLAB_LATEST_COMMENTS,
  GITLAB_PROJECT_PATH,
  GITLAB_PROJECT_PATH_EXAMPLE,
  GITLAB_TRACKER_KIND,
} from './gitlab-issues.constants';
import { GitLabIssuesError } from './gitlab-issues.errors';
import type {
  GitLabGroupEpics,
  GitLabIssueSearchRead,
  GitLabIssueSource,
  GitLabProjectIssues,
} from './gitlab-issues.interface';
import { GitLabIssuesMapper } from './gitlab-issues.mapper';
import type { GitLabIssueDetailPayload, GitLabIssuePayload } from './gitlab-issues.types';
import {
  epicsDataSchema,
  issueDetailSchema,
  issueNotesSchema,
  issuesSchema,
  issuesUserSchema,
} from './gitlab-issues.validators';
import { GitLabEpicsUtils } from './utils/gitlab-epics.utils';
import { GitLabIssueKeyUtils } from './utils/gitlab-issue-key.utils';
import { GitLabIssuePathsUtils } from './utils/gitlab-issue-paths.utils';
import { GitLabIterationsUtils } from './utils/gitlab-iterations.utils';

// The TicketTracker of GitLab's issues (D162), read-only, with the member's one GitLab token:
// a project's tickets are the issues of its Issues project, with its label, read over REST the
// most recently updated first. An issue's key is its full reference, group/project#12;
// open and assigned it is in progress, as on GitHub; its sprint its iteration; its epic its
// group's epic, read over GraphQL. The agents write the issues through GitLab's MCP server,
// never through this adapter.
@Injectable()
export class GitLabIssuesClient extends TicketTracker {
  readonly kind: TrackerKind = GITLAB_TRACKER_KIND;
  readonly keyExample = GITLAB_KEY_EXAMPLE;
  readonly projectKeyPattern = GITLAB_PROJECT_PATH;
  readonly projectKeyExample = GITLAB_PROJECT_PATH_EXAMPLE;
  override readonly refusedStatuses = GITLAB_REFUSED_STATUSES;
  // Its failures are the tracker's.
  private readonly errors: GitLabErrorKind = {
    of: (message, status) => new GitLabIssuesError(message, status),
  };

  constructor(
    private readonly api: GitLabApiUtils,
    private readonly mapper: GitLabIssuesMapper,
    private readonly keys: GitLabIssueKeyUtils,
    private readonly paths: GitLabIssuePathsUtils,
    private readonly epics: GitLabEpicsUtils,
    private readonly iterations: GitLabIterationsUtils,
    private readonly reads: GitLabReadsUtils,
    private readonly heard: HeardCommentsUtils,
    private readonly audience: GitLabAudienceUtils,
  ) {
    super();
  }

  // The issues of each source, one project after the other, until TRACKER_MAX_TICKETS were read; the
  // paths read are said one per line. Every Issues project is checked before GitLab is asked: one
  // that is no path refuses the read. A project whose read fails (a 403 or a 404 on it) is unread, and
  // the others are listed; a failure of the whole read — the token refused, the rate limit, GitLab not
  // reached — is thrown at once, as is the first failure when every project failed.
  async ticketsOf(
    owner: OwnerRef,
    { sources, includeDone }: TrackerSearch,
  ): Promise<TrackerSearchAnswer> {
    const reads = sources.map((source) => this.paths.sourceOf(source, includeDone));
    let projects: GitLabProjectIssues[] = [];
    for (const read of reads) {
      projects = projects.concat(
        await this.projectIssuesOf(owner, read, TRACKER_MAX_TICKETS - this.countOf(projects)),
      );
    }
    this.reads.assertSomeRead(projects.map(({ failure }) => failure));
    const today = this.iterations.today(new Date());
    return {
      query: reads.map((read) => this.paths.issuesOf(read, GITLAB_FIRST_PAGE)).join('\n'),
      tickets: projects
        .flatMap(({ issues }) => issues)
        .map((issue) => this.mapper.toTicket(issue, today)),
      truncated: projects.some(({ truncated }) => truncated),
      unread: projects.filter(({ failure }) => failure !== null).map(({ project }) => project),
    };
  }

  // The project a project works on, when its Tickets name none: its own issues, on GitLab only.
  override defaultProjectKeyOf({ codeHost, codeHostRepo }: TrackerRepositoryRef): string | null {
    const own = codeHost === GITLAB_CONNECTOR_KEY ? codeHostRepo : null;
    return own !== null && GITLAB_PROJECT_PATH.test(own) ? own : null;
  }

  // The open epics of the projects' groups and of their ancestors, the most recently updated first
  // across the groups, each once, at most TRACKER_MAX_EPICS: each group's work items of type
  // Epic. A group GitLab shows the token none of — a tier with no epics, a group it may not read —
  // gives none; a group whose query fails is skipped, and the others' epics are offered. A failure of
  // the whole read is thrown at once, as is the first failure when every group failed.
  async epicsOf(owner: OwnerRef, { projectKeys, text }: TrackerEpicSearch): Promise<TrackerEpic[]> {
    let groups: GitLabGroupEpics[] = [];
    for (const group of this.epics.groupsOf(projectKeys)) {
      groups = groups.concat(await this.groupEpicsOf(owner, group, text));
    }
    this.reads.assertSomeRead(groups.map(({ failure }) => failure));
    return this.epics
      .newestOnce(groups.flatMap(({ epics }) => epics))
      .slice(0, TRACKER_MAX_EPICS)
      .map((epic) => this.mapper.toEpic(epic));
  }

  async ticket(owner: OwnerRef, { key }: TrackerTicketRef): Promise<TrackerTicket> {
    return this.mapper.toTicket(await this.issueOf(owner, key), this.iterations.today(new Date()));
  }

  async ticketDetail(owner: OwnerRef, { key }: TrackerTicketRef): Promise<TrackerTicketDetail> {
    return this.mapper.toTicketDetail(
      await this.issueOf(owner, key),
      this.iterations.today(new Date()),
    );
  }

  // The newest notes, newest first, GitLab's own among them (fromIntegration).
  async latestComments(owner: OwnerRef, { key }: TrackerTicketRef): Promise<TrackerComment[]> {
    const { project, iid } = this.keys.partsOf(key);
    const notes = await this.get(
      owner,
      this.paths.notesOf(project, iid, GITLAB_LATEST_COMMENTS),
      issueNotesSchema,
    );
    return notes.map((note) => this.mapper.toComment(note));
  }

  // Everyone's in a private project; in one more than its members see, those of who pushes to it.
  override async heardAmong(
    owner: OwnerRef,
    { key, comments }: TrackerCommentsHeard,
  ): Promise<TrackerComment[]> {
    const { project } = this.keys.partsOf(key);
    return this.heard.of({
      comments,
      authorOf: ({ author }) => author,
      isPublic: () => this.audience.isPublic(owner, project, this.errors),
      mayWrite: (userId) => this.audience.mayWrite(owner, project, userId, this.errors),
    });
  }

  // The token's account: "me" in the filters of the dashboard.
  async myself(owner: OwnerRef, _site: SiteRef): Promise<TrackerAccount> {
    return this.accountOf(owner);
  }

  // The test of the GitLab connector's issues: the token's account.
  async checkAccess(owner: OwnerRef, _connectorKey: string): Promise<string> {
    const me = await this.accountOf(owner);
    return `Can read GitLab's issues as ${me.name}`;
  }

  branchSegmentOf(key: string): string {
    return this.keys.branchSegmentOf(key);
  }

  // An issue's page is gitlab.com/<path>/-/issues/<number>, whatever the API's URL.
  ticketUrlTemplate(_siteUrl: string): TicketUrlTemplate {
    return {
      template: `${GITLAB_SITE_URL}/${GITLAB_ISSUE_URL}`,
      keyPattern: GITLAB_ISSUE_KEY.source,
    };
  }

  // One issue with its description and its weight, by its key.
  private issueOf(owner: OwnerRef, key: string): Promise<GitLabIssueDetailPayload> {
    const { project, iid } = this.keys.partsOf(key);
    return this.get(owner, this.paths.issueOf(project, iid), issueDetailSchema);
  }

  private async accountOf(owner: OwnerRef): Promise<TrackerAccount> {
    return this.mapper.toAccount(await this.get(owner, 'user', issuesUserSchema));
  }

  // One project's read in one shape: its issues, or its own failure with none. The whole read's
  // failure is thrown (GitLabReadsUtils).
  private projectIssuesOf(
    owner: OwnerRef,
    source: GitLabIssueSource,
    limit: number,
  ): Promise<GitLabProjectIssues> {
    const { project } = source;
    return this.issuesOf(owner, source, limit).then(
      ({ issues, truncated }) => ({ project, issues, truncated, failure: null }),
      (failure: unknown) => ({
        project,
        issues: [],
        truncated: false,
        failure: this.reads.ownOrThrow(failure, this.errors),
      }),
    );
  }

  // The issues of one project, page after page, at most `limit`, each page naming the one after it.
  // Truncated when GitLab has a page more, or the last one read held more than the limit left room
  // for — a project the limit left no room for at all is not read, and says so too.
  private async issuesOf(
    owner: OwnerRef,
    source: GitLabIssueSource,
    limit: number,
  ): Promise<GitLabIssueSearchRead> {
    let issues: GitLabIssuePayload[] = [];
    let next: number | null = GITLAB_FIRST_PAGE;
    while (next !== null && issues.length < limit) {
      const page: GitLabPage<GitLabIssuePayload[]> = await this.api.page(
        owner,
        this.paths.issuesOf(source, next),
        issuesSchema,
        this.errors,
      );
      issues = issues.concat(page.items);
      next = page.next;
    }
    return { issues: issues.slice(0, limit), truncated: next !== null || issues.length > limit };
  }

  // The open epics of one group and of its ancestors, whose title or description holds the words, in
  // one shape: its epics, or its own failure with none.
  private groupEpicsOf(owner: OwnerRef, group: string, text: string): Promise<GitLabGroupEpics> {
    return this.api
      .query(
        owner,
        {
          query: GITLAB_EPICS_QUERY,
          variables: { group, search: this.epics.searchOf(text), first: TRACKER_MAX_EPICS },
        },
        epicsDataSchema,
        this.errors,
      )
      .then(
        (epics) => ({ epics, failure: null }),
        (failure: unknown) => ({
          epics: [],
          failure: this.reads.ownOrThrow(failure, this.errors),
        }),
      );
  }

  private countOf(projects: readonly GitLabProjectIssues[]): number {
    return projects.reduce((count, { issues }) => count + issues.length, 0);
  }

  private get<T extends z.ZodType>(owner: OwnerRef, path: string, schema: T): Promise<z.infer<T>> {
    return this.api.get(owner, path, schema, this.errors);
  }
}
