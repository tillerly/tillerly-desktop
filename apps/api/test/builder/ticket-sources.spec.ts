import { describe, expect, test } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import type { TicketsConnection } from '../../src/projects/projects.interface';
import type {
  SitedProject,
  SitedSearchAnswer,
  SitedTicket,
} from '../../src/builder/project-tickets/project-tickets.interface';
import { TicketSourcesUtils } from '../../src/builder/project-tickets/utils/ticket-sources.utils';
import { projectRecord, ticketsOf } from '../projects/project-fixtures';

// Proves `TicketSourcesUtils` alone: a project on a known site is a source, and one without
// Tickets, without a site, naming no project (`noTicketsKey`) or one of another shape
// (`badTicketsKey`, D134) is not, named with why; the sites grouped, the outcomes kept with each
// answer's `unread`, the rules of a site (`rulesAt`); a project its site left unread is
// `notRead`, and those whose filter read nothing on a site read whole are `readsNoTicket`.
const sources = new TicketSourcesUtils(new ErrorUtils());

const SITE = 'https://acme.atlassian.net/';

// A project on a site, its Tickets as given, the project they name of its tracker's shape unless
// said.
const project = (
  name: string,
  tickets: Partial<TicketsConnection> | null = {},
  siteUrl: string | null = SITE,
  keyAccepted = true,
  ticketsKey: string | null = null,
): SitedProject => ({
  project: projectRecord(name, {
    tickets:
      tickets &&
      ticketsOf({
        label: tickets.label === undefined ? 'loan-application' : tickets.label,
        tracker: tickets.tracker === undefined ? 'jira' : tickets.tracker,
        projectKey: tickets.projectKey === undefined ? 'ACME' : tickets.projectKey,
      }),
  }),
  siteUrl,
  keyAccepted,
  codeHost: null,
  ticketsKey,
});

describe('TicketSourcesUtils.sourcesOf', () => {
  test('Given a project with its Tickets on a known site, when read, then it is a source, on its site without the trailing slash', () => {
    expect(sources.sourcesOf([project('loan')])).toEqual({
      sources: [
        {
          projectId: 'p-loan',
          projectName: 'loan',
          codeHost: null,
          tracker: 'jira',
          siteUrl: 'https://acme.atlassian.net',
          projectKey: 'ACME',
          label: 'loan-application',
          ticketsKey: null,
        },
      ],
      unconfigured: [],
    });
  });

  test('Given a project with a project key and no label, when read, then it is a source of its whole project', () => {
    expect(sources.sourcesOf([project('loan', { label: null })]).sources[0]?.label).toBeNull();
  });

  test('Given a project without Tickets, or whose site is not known, when read, then it is not a source, and is named with why', () => {
    expect(sources.sourcesOf([project('web', null), project('api', {}, null)])).toEqual({
      sources: [],
      unconfigured: [
        { id: 'p-web', name: 'web', reason: 'noTickets', ticketsKey: null },
        { id: 'p-api', name: 'api', reason: 'noSite', ticketsKey: null },
      ],
    });
  });

  test('Given a project whose Tickets connector is no tracker, when read, then it is named as having no Tickets', () => {
    expect(sources.sourcesOf([project('web', { tracker: null })]).unconfigured).toEqual([
      { id: 'p-web', name: 'web', reason: 'noTickets', ticketsKey: null },
    ]);
  });

  test('Given a project whose Tickets name no project, and one whose project is not of its tracker’s shape, when read, then neither is a source, each named with why, and the project beside them still is', () => {
    expect(
      sources.sourcesOf([
        project('shop', { projectKey: null }),
        project('ledger', { projectKey: 'KL' }, SITE, false),
        project('loan'),
      ]),
    ).toEqual({
      sources: [
        {
          projectId: 'p-loan',
          projectName: 'loan',
          codeHost: null,
          tracker: 'jira',
          siteUrl: 'https://acme.atlassian.net',
          projectKey: 'ACME',
          label: 'loan-application',
          ticketsKey: null,
        },
      ],
      unconfigured: [
        { id: 'p-shop', name: 'shop', reason: 'noTicketsKey', ticketsKey: null },
        { id: 'p-ledger', name: 'ledger', reason: 'badTicketsKey', ticketsKey: null },
      ],
    });
  });
});

describe('TicketSourcesUtils.onceEach', () => {
  // A ticket read on a site, as one search of it answered: only its key and its site matter here.
  const readOn = (siteUrl: string, key: string, summary = key): SitedTicket =>
    ({
      ticket: { key, summary },
      site: { tracker: 'github', siteUrl, ticketUrlTemplate: null },
    }) as unknown as SitedTicket;

  test('Given one ticket read by two searches of a site — two projects whose filters read one repository —, when the list is made, then it is listed once, at its first place, and the others stay in their order', () => {
    const listed = sources.onceEach([
      readOn('https://github.com', 'acme/storefront#12', 'first read'),
      readOn('https://github.com', 'acme/storefront#13'),
      readOn('https://github.com', 'acme/storefront#12', 'second read'),
    ]);

    expect(listed.map(({ ticket }) => ticket.summary)).toEqual([
      'first read',
      'acme/storefront#13',
    ]);
  });

  test('Given one key read on two sites, when the list is made, then each site keeps its own', () => {
    expect(
      sources.onceEach([
        readOn('https://github.com', 'acme/shop#1'),
        readOn('https://github.acme.example', 'acme/shop#1'),
      ]),
    ).toHaveLength(2);
  });
});

describe('TicketSourcesUtils.bySite', () => {
  test('Given sources on two sites, when grouped, then each site is searched once with its projects, in their order', () => {
    const { sources: read } = sources.sourcesOf([
      project('loan'),
      project('other', {}, 'https://other.atlassian.net'),
      project('web', { label: 'checkout-web' }),
    ]);

    expect(
      sources.bySite(read).map((group) => [group.siteUrl, group.sources.map((s) => s.label)]),
    ).toEqual([
      ['https://acme.atlassian.net', ['loan-application', 'checkout-web']],
      ['https://other.atlassian.net', ['loan-application']],
    ]);
  });
});

describe('TicketSourcesUtils.outcomesOf', () => {
  test('Given two sites and one that cannot be read, when the searches end, then the answers and queries are kept and the failed site is named with why', () => {
    // given
    const groups = sources.bySite(
      sources.sourcesOf([project('loan'), project('other', {}, 'https://other.atlassian.net')])
        .sources,
    );
    const answer = { query: 'project = "ACME"', tickets: [], truncated: false, unread: ['ACME'] };

    // when
    const outcomes = sources.outcomesOf(groups, [
      { status: 'fulfilled', value: answer },
      { status: 'rejected', reason: new Error('Jira refused the credential (401)') },
    ]);

    // then
    expect(outcomes).toEqual({
      answers: [
        {
          tracker: 'jira',
          siteUrl: 'https://acme.atlassian.net',
          query: 'project = "ACME"',
          tickets: [],
          truncated: false,
          unread: ['ACME'],
        },
      ],
      queries: [
        { tracker: 'jira', siteUrl: 'https://acme.atlassian.net', query: 'project = "ACME"' },
      ],
      failures: [
        {
          tracker: 'jira',
          siteUrl: 'https://other.atlassian.net',
          message: 'Jira refused the credential (401)',
        },
      ],
    });
  });
});

describe('TicketSourcesUtils.rulesAt', () => {
  test('Given projects read on two sites, when the rules of one are asked, then only its projects are, as rules of the repository rule (D132), each with the code host of its repository', () => {
    const onGitHub: SitedProject = {
      project: project('web', { label: null }).project,
      siteUrl: SITE,
      keyAccepted: true,
      codeHost: { key: 'github', name: 'GitHub' },
      ticketsKey: null,
    };
    const { sources: read } = sources.sourcesOf([
      project('loan'),
      project('other', {}, 'https://other.atlassian.net'),
      onGitHub,
    ]);

    expect(
      sources.rulesAt(read, { tracker: 'jira', siteUrl: 'https://acme.atlassian.net' }),
    ).toEqual([
      { id: 'p-loan', name: 'loan', projectKey: 'ACME', label: 'loan-application', codeHost: null },
      {
        id: 'p-web',
        name: 'web',
        projectKey: 'ACME',
        label: null,
        codeHost: { key: 'github', name: 'GitHub' },
      },
    ]);
  });
});

describe('TicketSourcesUtils.readingNoneOf', () => {
  const ACME = { tracker: 'jira' as const, siteUrl: 'https://acme.atlassian.net' };
  const OTHER = { tracker: 'jira' as const, siteUrl: 'https://other.atlassian.net' };
  const { sources: read } = sources.sourcesOf([
    project('api', { label: 'team-pay' }),
    project('merchants', { label: 'tam-pay' }),
    project('elsewhere', {}, `${OTHER.siteUrl}/`),
  ]);
  const answered = (
    site: typeof ACME,
    truncated: boolean,
    unread: string[] = [],
  ): SitedSearchAnswer => ({
    tracker: site.tracker,
    siteUrl: site.siteUrl,
    query: 'project = "ACME"',
    tickets: [],
    truncated,
    unread,
  });
  // One ticket, read by api's filter and startable in merchants, whose label it does not carry.
  const tickets = [
    {
      repositories: [
        { id: 'p-api', name: 'api', read: true, codeHost: null },
        { id: 'p-merchants', name: 'merchants', read: false, codeHost: null },
      ],
    },
  ];

  test('Given a site read whole where a project’s filter read no ticket — its label mistyped —, when the list is made, then that project is named, readsNoTicket (D132)', () => {
    expect(
      sources.readingNoneOf({
        sources: read,
        answers: [answered(ACME, false), answered(OTHER, false)],
        tickets,
      }),
    ).toEqual([
      { id: 'p-merchants', name: 'merchants', reason: 'readsNoTicket', ticketsKey: null },
      { id: 'p-elsewhere', name: 'elsewhere', reason: 'readsNoTicket', ticketsKey: null },
    ]);
  });

  test('Given a site whose answer was cut short, or that failed, when the list is made, then none of its projects is named: their tickets may be beyond what was read', () => {
    expect(
      sources.readingNoneOf({ sources: read, answers: [answered(ACME, true)], tickets }),
    ).toEqual([]);
  });

  test('Given a site that answered but could not read one of its projects, when the list is made, then that project is named notRead, never readsNoTicket, and the others of the site are still told, each with what its tracker reads its tickets in', () => {
    const { sources: onGitHub } = sources.sourcesOf([
      project('shop', { tracker: 'github', projectKey: 'acme/shop' }, SITE, true, 'repository'),
      project('gone', { tracker: 'github', projectKey: 'acme/gone' }, SITE, true, 'repository'),
    ]);
    const answers = [
      {
        tracker: 'github' as const,
        siteUrl: 'https://acme.atlassian.net',
        query: 'repo:acme/shop',
        tickets: [],
        truncated: false,
        unread: ['acme/gone'],
      },
    ];

    expect(sources.unreadOf({ sources: onGitHub, answers })).toEqual([
      { id: 'p-gone', name: 'gone', reason: 'notRead', ticketsKey: 'repository' },
    ]);
    expect(sources.readingNoneOf({ sources: onGitHub, answers, tickets: [] })).toEqual([
      { id: 'p-shop', name: 'shop', reason: 'readsNoTicket', ticketsKey: 'repository' },
    ]);
  });
});
