import { GITHUB_CONNECTOR } from '../../src/providers/github/github.constants';
import { ConnectorCatalogueUtils } from '../../src/connectors/utils/connector-catalogue.utils';
import { describe, expect, test } from 'vitest';
import { ProjectTicketsService } from '../../src/builder/project-tickets/project-tickets.service';
import type { BuilderTicketRepository } from '../../src/builder/builder-ticket.repository';
import { RepositoryMatchUtils } from '../../src/projects/utils/repository-match.utils';
import { TicketSourcesUtils } from '../../src/builder/project-tickets/utils/ticket-sources.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import type { TicketTracker } from '../../src/connectors/trackers/ticket-tracker.port';
import { JIRA_PROJECT_KEY } from '../../src/providers/atlassian/tracker/jira.constants';
import { JiraClient } from '../../src/providers/atlassian/tracker/jira.client';
import { TicketTrackersService } from '../../src/connectors/trackers/ticket-trackers.service';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import type { CodeHost } from '../../src/connectors/code-hosts/code-host.port';
import { TrackerSitesUtils } from '../../src/connectors/trackers/utils/tracker-sites.utils';
import { SiteUrlUtils } from '../../src/common/utils/site-url.utils';
import { TrackerSprintsUtils } from '../../src/connectors/trackers/utils/tracker-sprints.utils';
import type { PlannedTicketRef } from '../../src/plans/plans.interface';
import type { PlansService } from '../../src/plans/plans.service';
import type { PlanQueriesService } from '../../src/plans/plan-queries.service';
import { ProjectMapper } from '../../src/projects/project.mapper';
import type { ProjectRecord } from '../../src/projects/projects.interface';
import type { ProjectRepository } from '../../src/projects/project.repository';
import { ProjectsService } from '../../src/projects/projects.service';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import type { TicketQueriesService } from '../../src/work/tickets/ticket-queries.service';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { projectRecord, ticketsOf } from '../projects/project-fixtures';
import { OWNER } from '../tenancy/owner-fixtures';
import type { TenantRef } from '../../src/tenancy/tenancy.interface';
import { TtlCacheUtils } from '../../src/common/utils/ttl-cache.utils';
import { StartBranchRulesUtils } from '../../src/builder/project-tickets/utils/start-branch-rules.utils';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { ImportedTicketUtils } from '../../src/plans/utils/imported-ticket.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { PullRequest } from '../../src/connectors/code-hosts/code-hosts.interface';
import type { TicketRecord } from '../../src/work/work.interface';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';
import type { TrackerTicket } from '../../src/connectors/trackers/trackers.types';

// Proves `ProjectTicketsService` over stand-ins of the projects, Planning and Delivery, with the
// real code hosts' and trackers' services and utils: the checks of Start (`admit`) — a ticket
// read by its project's filter or of its project key (D132), a ticket of a plan, an epic, another
// project key, a project without Tickets, without a site or disabled, each refused with its code,
// and an existing branch chosen (D136) —, and the list of the enabled projects' tickets, each
// with the projects that read it, its site and why a project is not read.
//
// Seen failing before the service existed.
const ticket = (change: Partial<TrackerTicket> = {}): TrackerTicket => ({
  key: 'ACME-12',
  summary: 'Retry the checkout on a timeout',
  status: 'To Do',
  statusCategory: 'todo',
  issueType: 'Bug',
  isEpic: false,
  priority: null,
  assignee: null,
  assigneeId: null,
  labels: ['checkout'],
  components: [],
  projectKey: 'ACME',
  parentKey: null,
  parentSummary: null,
  updated: '2026-10-03T08:00:00.000Z',
  sprints: [],
  ...change,
});

const NOT_ASKED = {} as never;

// On Bitbucket, the code host the list names for its repository.
const CHECKOUT = projectRecord(
  'checkout',
  { tickets: ticketsOf({ label: 'checkout' }) },
  { codeHost: 'bitbucket', codeHostRepo: 'acme/checkout' },
);

const serviceOver = ({
  read = ticket(),
  planned = [],
  projects = [CHECKOUT],
  discarded = [],
  branches = [],
  openPullRequests = [],
  heldBy = null,
  chosenBy = null,
  own = null,
}: {
  read?: TrackerTicket;
  planned?: PlannedTicketRef[];
  projects?: ProjectRecord[];
  discarded?: string[];
  // The repository's branches on the code host, its open pull requests, and the key of the open
  // ticket on the branch Start is asked for (D136).
  branches?: string[];
  openPullRequests?: PullRequest[];
  heldBy?: string | null;
  // The key an active Builder ticket started on the branch, and the key's own ticket (D136).
  chosenBy?: string | null;
  own?: TicketRecord | null;
}) => {
  const jira = {
    kind: 'jira',
    ticket: () => Promise.resolve(read),
    ticketsOf: () =>
      Promise.resolve({ query: 'project = "ACME"', tickets: [read], truncated: false, unread: [] }),
    // A Jira project's key, as the adapter shapes it.
    projectKeyPattern: JIRA_PROJECT_KEY,
    // The account of the credential on a site is that site's own.
    myself: (_owner: TenantRef, { siteUrl }: { siteUrl: string }) =>
      Promise.resolve({ id: `me on ${siteUrl}`, name: 'Me' }),
    // The page of a ticket is the adapter's own (Jira's browse/<KEY>), answered by the API.
    ticketUrlTemplate: JiraClient.prototype.ticketUrlTemplate,
    // A Jira key is a branch's segment as it is.
    branchSegmentOf: (key: string) => key,
  } as unknown as TicketTracker;
  // The real service over the projects of the folder: which projects own tickets is its rule.
  const projectsService = new ProjectsService(
    {
      findRecord: (_tenant: TenantRef, id: string) =>
        Promise.resolve(projects.find((project) => project.id === id)),
      present: () => Promise.resolve(projects.filter((project) => project.present)),
    } as unknown as ProjectRepository,
    new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    // What admitting and listing the tickets never ask: settings, code hosts, connectors, trackers,
    // schedule, rules, scan plan, transactions.
    NOT_ASKED,
    NOT_ASKED,
    NOT_ASKED,
    NOT_ASKED,
    NOT_ASKED,
    NOT_ASKED,
    NOT_ASKED,
    NOT_ASKED,
  );
  return new ProjectTicketsService(
    projectsService,
    {
      discard: (_owner: TenantRef, planId: string) => {
        discarded.push(planId);
        return Promise.resolve();
      },
    } as unknown as PlansService,
    {
      plannedTickets: () => Promise.resolve(planned),
      keyChosenOnBranch: () => Promise.resolve(chosenBy),
    } as unknown as PlanQueriesService,
    {
      sessionsByKeys: () => Promise.resolve([]),
      keyOnBranch: () => Promise.resolve(heldBy),
      findByKey: () => Promise.resolve(own),
    } as unknown as TicketQueriesService,
    { refsOf: () => Promise.resolve([]) } as unknown as BuilderTicketRepository,
    new TicketTrackersService([jira], new TrackerSitesUtils(new SiteUrlUtils())),
    new TicketSourcesUtils(new ErrorUtils()),
    new RepositoryMatchUtils(),
    new TrackerSprintsUtils(),
    new TicketSessionsUtils(),
    new TtlCacheUtils(),
    // The code host of the projects' repositories, as the catalogue names it, with their branches and
    // open pull requests.
    new CodeHostsService(
      [
        {
          connectorKey: 'bitbucket',
          name: 'Bitbucket',
          branchExists: (_owner: TenantRef, { branch }: { branch: string }) =>
            Promise.resolve(branches.includes(branch)),
          openPullRequestInto: (_owner: TenantRef, { branch }: { branch: string }) =>
            Promise.resolve(openPullRequests.find((pr) => pr.destinationBranch === branch) ?? null),
        } as unknown as CodeHost,
      ],
      new RepositoryUrlUtils(),
    ),
    new StartBranchRulesUtils(),
    new TicketBranchUtils(),
    new ImportedTicketUtils(),
    new OptionalUtils(),
    // GitHub's row of the catalogue: what its Tickets read its tickets in (D229's word, ticketsKey).
    new ConnectorCatalogueUtils([GITHUB_CONNECTOR]),
  );
};

// The ticket's own open ticket, on a branch (D136).
const ownTicketOn = (branch: string): TicketRecord => ({
  id: 'ticket-ACME-12',
  owner: OWNER,
  projectId: 'p-checkout',
  key: 'ACME-12',
  slot: 1,
  branch,
  pullRequestId: null,
  headCommit: null,
  status: 'needs_human',
  lastCommentSeen: null,
  reviewCommentCursor: null,
  waitingSince: null,
  notes: null,
  claimedAt: new Date(0),
  createdAt: new Date(0),
  updatedAt: new Date(0),
});

// The same repository before its base branch is known (D136).
const WITH_NO_BASE = projectRecord(
  'checkout',
  { tickets: ticketsOf({ label: 'checkout' }) },
  { codeHost: 'bitbucket', codeHostRepo: 'acme/checkout', baseBranch: null },
);

// An open pull request of the repository, from one branch to another.
const openPullRequest = (
  id: number,
  sourceBranch: string,
  destinationBranch: string,
): PullRequest => ({
  id,
  title: `PR ${id}`,
  state: 'open',
  sourceBranch,
  destinationBranch,
  author: null,
  authorIds: [],
  createdOn: null,
  updatedOn: null,
  mergeCommit: null,
  headCommit: null,
});

const START = { key: 'ACME-12', projectId: 'p-checkout' };

// What a case changes of the world a start is admitted in: the branches, the open pull requests, who
// holds or chose the branch, the member's own open ticket's branch, a project with no base branch.
interface RefusingFacts {
  branches?: string[];
  openPullRequests?: PullRequest[];
  heldBy?: string;
  chosenBy?: string;
  ownOnBranch?: string;
  unknownBase?: boolean;
}

describe('ProjectTicketsService.admit: an existing branch chosen at Start (D136)', () => {
  test('Given a branch of the repository no open pull request goes to and no open ticket is on, when the ticket is started on it, then it is admitted', async () => {
    const admitted = await serviceOver({
      branches: ['ACME-12-spike', 'develop'],
      openPullRequests: [openPullRequest(3, 'ACME-12-spike', 'develop')],
    }).admit({ key: 'ACME-12', projectId: 'p-checkout', branch: 'ACME-12-spike' }, OWNER);

    expect(admitted.project.id).toBe('p-checkout');
  });

  // The repository has ACME-12-spike and its base branch, develop, unless the case says otherwise.
  test.each([
    [
      'a branch the repository does not have',
      'ACME-12-spike',
      { branches: ['develop'] },
      'BRANCH_NOT_ON_CODE_HOST',
    ],
    ['the repository’s base branch', 'develop', {}, 'BRANCH_IS_BASE'],
    [
      'a repository whose base branch is unknown',
      'ACME-12-spike',
      { unknownBase: true },
      'BASE_BRANCH_UNKNOWN',
    ],
    [
      'the destination of an open pull request',
      'ACME-12-spike',
      { openPullRequests: [openPullRequest(1, 'feat/ACME-11', 'ACME-12-spike')] },
      'BRANCH_IS_DESTINATION',
    ],
    [
      'the branch of another open ticket',
      'ACME-12-spike',
      { heldBy: 'ACME-9' },
      'TICKET_BRANCH_HELD',
    ],
    [
      'the branch another active Builder ticket started on, not claimed yet',
      'ACME-12-spike',
      { chosenBy: 'ACME-10' },
      'TICKET_BRANCH_HELD',
    ],
    [
      'another branch than the one its own open ticket keeps',
      'ACME-12-spike',
      { ownOnBranch: 'fix/ACME-12' },
      'TICKET_OPEN_ON_ANOTHER_BRANCH',
    ],
  ])(
    'Given %s, when the ticket is started on it, then it is refused, with its code',
    async (_case, branch, facts: RefusingFacts, code) => {
      const service = serviceOver({
        branches: facts.branches ?? ['ACME-12-spike', 'develop'],
        openPullRequests: facts.openPullRequests ?? [],
        heldBy: facts.heldBy ?? null,
        chosenBy: facts.chosenBy ?? null,
        own: facts.ownOnBranch === undefined ? null : ownTicketOn(facts.ownOnBranch),
        projects: facts.unknownBase ? [WITH_NO_BASE] : [CHECKOUT],
      });

      await expect(
        service.admit({ key: 'ACME-12', projectId: 'p-checkout', branch }, OWNER),
      ).rejects.toMatchObject({ code });
    },
  );

  test('Given the branch of the ticket’s own open ticket, when it is started on it again, then it is admitted: the branch is its own', async () => {
    const admitted = await serviceOver({
      branches: ['ACME-12-spike'],
      heldBy: 'ACME-12',
    }).admit({ key: 'ACME-12', projectId: 'p-checkout', branch: 'ACME-12-spike' }, OWNER);

    expect(admitted.ticket.key).toBe('ACME-12');
  });
});

describe('ProjectTicketsService.admit: the checks of Start', () => {
  test('Given a ticket the project’s filter reads, when it is started there, then it is admitted with its project', async () => {
    const admitted = await serviceOver({}).admit(START, OWNER);

    expect(admitted.project.id).toBe('p-checkout');
    expect(admitted.ticket.key).toBe('ACME-12');
  });

  test('Given a ticket of the project’s tracker project without its label — a label mistyped, or a team’s —, when it is started there, then it is admitted: the label decides what is listed, not where it starts (D132)', async () => {
    const admitted = await serviceOver({ read: ticket({ labels: ['web'] }) }).admit(START, OWNER);

    expect(admitted.project.id).toBe('p-checkout');
  });

  test('Given a ticket of a plan, an epic, or a ticket of another tracker project, when it is started, then it is refused, each with its code', async () => {
    const plan: PlannedTicketRef = {
      id: 'ticket-12',
      ticketKey: 'ACME-12',
      title: 'retry on a timeout',
      projectId: 'p-checkout',
      withdrawn: false,
      position: 2,
      origin: 'planned',
      planId: 'plan-1',
      planTitle: 'Retries',
      planOwnerId: OWNER.memberId,
      projectName: 'checkout',
    };

    await expect(serviceOver({ planned: [plan] }).admit(START, OWNER)).rejects.toMatchObject({
      code: 'TICKET_OF_A_PLAN',
    });
    await expect(
      serviceOver({ read: ticket({ issueType: 'Epic', isEpic: true }) }).admit(START, OWNER),
    ).rejects.toMatchObject({ code: 'EPIC_NOT_STARTABLE' });
    await expect(
      serviceOver({ read: ticket({ key: 'WEB-12', projectKey: 'WEB' }) }).admit(
        { key: 'WEB-12', projectId: 'p-checkout' },
        OWNER,
      ),
    ).rejects.toMatchObject({
      code: 'TICKET_NOT_OF_REPOSITORY',
      message: 'WEB-12 cannot start in checkout: its Tickets are those of ACME',
    });
  });

  test('Given the Builder’s plan of a key no Builder ticket holds (a cancel that failed half-way), when the key is started, then that plan is discarded and the ticket admitted', async () => {
    const left: PlannedTicketRef = {
      id: 'ticket-12',
      ticketKey: 'ACME-12',
      title: 'retry on a timeout',
      projectId: 'p-checkout',
      withdrawn: false,
      position: 1,
      origin: 'imported',
      planId: 'plan-left',
      planTitle: 'ACME-12',
      planOwnerId: OWNER.memberId,
      projectName: 'checkout',
    };
    const discarded: string[] = [];

    const admitted = await serviceOver({ planned: [left], discarded }).admit(START, OWNER);

    expect(admitted.ticket.key).toBe('ACME-12');
    expect(discarded).toEqual(['plan-left']);
  });

  test("Given the Builder's plan of a key left by a colleague, when the key is started, then their plan stays and the start is refused as a plan's ticket (D68)", async () => {
    const theirs: PlannedTicketRef = {
      id: 'ticket-12',
      ticketKey: 'ACME-12',
      title: 'retry on a timeout',
      projectId: 'p-checkout',
      withdrawn: false,
      position: 1,
      origin: 'imported',
      planId: 'plan-theirs',
      planTitle: 'ACME-12',
      planOwnerId: 'member-colleague',
      projectName: 'checkout',
    };
    const discarded: string[] = [];

    await expect(
      serviceOver({ planned: [theirs], discarded }).admit(START, OWNER),
    ).rejects.toMatchObject({ code: 'TICKET_OF_A_PLAN' });
    expect(discarded).toEqual([]);
  });

  test('Given a project without Tickets, or one gone from the folder, when a ticket is started there, then it is refused', async () => {
    const bare = projectRecord('bare');
    await expect(
      serviceOver({ projects: [bare] }).admit({ key: 'ACME-12', projectId: 'p-bare' }, OWNER),
    ).rejects.toMatchObject({ code: 'NO_TICKET_TRACKER' });
    await expect(
      serviceOver({ projects: [{ ...CHECKOUT, present: false }] }).admit(START, OWNER),
    ).rejects.toMatchObject({ code: 'UNKNOWN_REPOSITORY' });
  });

  test('Given a project whose Tickets connector has no site URL, when a ticket is started there, then it is refused with its own sentence, naming the connector', async () => {
    const siteless = projectRecord('checkout', {
      tickets: ticketsOf({ connectorName: 'Jira', builtIn: true, url: null }),
    });

    await expect(serviceOver({ projects: [siteless] }).admit(START, OWNER)).rejects.toMatchObject({
      code: 'TICKET_SITE_NOT_SET',
      message:
        'Jira has no site URL: set it on Settings › Connectors to read the tickets of checkout',
    });
  });

  test('Given a disabled project, when a ticket is started there, then it is refused: the resolvers work only on enabled projects', async () => {
    await expect(
      serviceOver({ projects: [{ ...CHECKOUT, enabled: false }] }).admit(START, OWNER),
    ).rejects.toMatchObject({ code: 'RESOLVERS_NEED_ENABLED_PROJECT' });
  });
});

describe('ProjectTicketsService.list: the tickets of the enabled projects', () => {
  test('Given an enabled project read on its site, when the list is read, then each ticket names the projects whose filter reads it, its site and the page of a ticket there, and nothing is unconfigured', async () => {
    const view = await serviceOver({ projects: [CHECKOUT, projectRecord('bare')] }).list({
      includeDone: false,
      viewer: OWNER,
    });

    expect(view.tickets.map((row) => [row.key, row.repositories])).toEqual([
      [
        'ACME-12',
        [
          {
            id: 'p-checkout',
            name: 'checkout',
            read: true,
            codeHost: { key: 'bitbucket', name: 'Bitbucket' },
          },
        ],
      ],
    ]);
    expect(view.tickets[0]?.site).toEqual({
      tracker: 'jira',
      siteUrl: 'https://acme.atlassian.net',
      ticketUrlTemplate: { template: 'https://acme.atlassian.net/browse/{key}', keyPattern: null },
    });
    expect(view.unconfigured).toEqual([
      { id: 'p-bare', name: 'bare', reason: 'noTickets', ticketsKey: null },
    ]);
    expect(view.accounts).toEqual([
      {
        tracker: 'jira',
        siteUrl: 'https://acme.atlassian.net',
        account: { id: 'me on https://acme.atlassian.net', name: 'Me' },
      },
    ]);
    expect(view).not.toHaveProperty('picked');
  });

  test('Given projects on two sites, when the list is read, then the viewer’s account is told for each site, its own: an id of one tracker is no account on another', async () => {
    const other = projectRecord('other', {
      tickets: ticketsOf({ url: 'https://other.atlassian.net/' }),
    });

    const view = await serviceOver({ projects: [CHECKOUT, other] }).list({
      includeDone: false,
      viewer: OWNER,
    });

    expect(view.accounts.map(({ siteUrl, account }) => [siteUrl, account?.id])).toEqual([
      ['https://acme.atlassian.net', 'me on https://acme.atlassian.net'],
      ['https://other.atlassian.net', 'me on https://other.atlassian.net'],
    ]);
  });

  test('Given a disabled project whose filter reads a ticket too, when the list is read, then the ticket is not offered to it', async () => {
    const off = projectRecord('off', { tickets: ticketsOf({ label: null }) });

    const view = await serviceOver({ projects: [CHECKOUT, { ...off, enabled: false }] }).list({
      includeDone: false,
      viewer: OWNER,
    });

    expect(view.tickets.map((row) => row.repositories.map((r) => r.name))).toEqual([['checkout']]);
  });

  test('Given two enabled projects of the ticket’s tracker project, one of them with a label no ticket carries, when the list is read, then the ticket can start in both, the one that reads it first, and the other is named readsNoTicket (D132)', async () => {
    const mistyped = projectRecord('merchants', { tickets: ticketsOf({ label: 'chekout' }) });

    const view = await serviceOver({ projects: [mistyped, CHECKOUT] }).list({
      includeDone: false,
      viewer: OWNER,
    });

    expect(view.tickets.map((row) => row.repositories)).toEqual([
      [
        {
          id: 'p-checkout',
          name: 'checkout',
          read: true,
          codeHost: { key: 'bitbucket', name: 'Bitbucket' },
        },
        // A repository on no code host the service knows names none.
        { id: 'p-merchants', name: 'merchants', read: false, codeHost: null },
      ],
    ]);
    expect(view.unconfigured).toEqual([
      { id: 'p-merchants', name: 'merchants', reason: 'readsNoTicket', ticketsKey: null },
    ]);
  });

  test('Given an enabled project of another tracker project on the same site, when the list is read, then the ticket cannot start there', async () => {
    const web = projectRecord('web', { tickets: ticketsOf({ projectKey: 'WEB' }) });

    const view = await serviceOver({ projects: [CHECKOUT, web] }).list({
      includeDone: false,
      viewer: OWNER,
    });

    expect(view.tickets.map((row) => row.repositories.map((r) => r.name))).toEqual([['checkout']]);
  });

  test('Given an enabled project on the built-in Jira connector with no site URL, when the list is read, then it is unconfigured: a connector is read on its own URL only', async () => {
    const noSite = projectRecord('no-site', {
      tickets: ticketsOf({ connectorKey: 'jira', builtIn: true, url: null }),
    });

    const view = await serviceOver({ projects: [CHECKOUT, noSite] }).list({
      includeDone: false,
      viewer: OWNER,
    });

    expect(view.unconfigured).toEqual([
      { id: 'p-no-site', name: 'no-site', reason: 'noSite', ticketsKey: null },
    ]);
    expect(view.tickets.map((row) => row.site.siteUrl)).toEqual(['https://acme.atlassian.net']);
  });

  test('Given an enabled project on GitHub’s Tickets, not read, when the list is read, then it is named with what GitHub reads its tickets in, the word its notice says', async () => {
    const onGitHub = projectRecord('shop', {
      tickets: ticketsOf({ connectorKey: 'github', tracker: 'github', url: null }),
    });

    const view = await serviceOver({ projects: [CHECKOUT, onGitHub] }).list({
      includeDone: false,
      viewer: OWNER,
    });

    expect(view.unconfigured).toEqual([
      { id: 'p-shop', name: 'shop', reason: 'noSite', ticketsKey: 'repository' },
    ]);
  });
});
