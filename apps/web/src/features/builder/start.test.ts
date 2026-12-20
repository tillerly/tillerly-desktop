import { describe, expect, test } from 'vitest';
import {
  CHECKOUT,
  INSTALMENTS,
  MERCHANTS,
  MY_ACCOUNTS,
  projectTicket,
  SPRINT_41,
  SPRINT_42,
  SPRINT_43,
} from '@/mocks/fixtures/builder';
import {
  BLOCKED,
  blockedLabelOf,
  NEXT_STEPS,
  resolverSlotsOf,
  slotLineOf,
  ticketFactsOf,
} from './start-detail';
import {
  chosenLabelOf,
  codeHostChoicesOf,
  hasSprints,
  hiddenCountOf,
  repositoryChoicesOf,
  showsCodeHostFilter,
  sprintChoicesOf,
} from './start-filter-options';
import {
  clearedFilters,
  startFiltersOf,
  withCodeHost,
  withRepositoryShown,
  withSearch,
  withSprint,
} from './start-filter-params';
import { FILTER_ANY, SPRINT_BACKLOG } from './start-filter-values';
import { chosenOf, listedOf, repositoryNameOf, sprintNameOf, visibleOf } from './start-list';
import type {
  ProjectTicketsView,
  ProjectTicketView,
} from '@tillerly/contracts/builder/project-tickets/project-tickets.types';

// Start Workflow's rules: the filters the URL holds and the sidebar offers, the list — what it
// leaves out, its order, what each filter narrows, the ticket the URL chooses —, and what its
// detail says of a ticket, the slots and what happens next.

// The list's answer for the tickets given, the member's account on their site.
const viewOf = (tickets: ProjectTicketView[]): ProjectTicketsView => ({
  queries: [],
  tickets,
  truncated: false,
  accounts: MY_ACCOUNTS,
  unconfigured: [],
  failures: [],
});

const NO_FILTERS = startFiltersOf(new URLSearchParams());

const keysOf = (tickets: readonly ProjectTicketView[]): string[] =>
  tickets.map((ticket) => ticket.key);

describe('the filters of Start Workflow, in the URL', () => {
  test('Given no parameter, when the filters are read, then every ticket is let through', () => {
    expect(NO_FILTERS).toEqual({
      search: '',
      codeHost: FILTER_ANY,
      sprint: FILTER_ANY,
      hidden: [],
    });
  });

  test('Given an old link on the active sprint, or a sprint that is no id, when it is read, then every sprint is', () => {
    expect(startFiltersOf(new URLSearchParams('sprint=active')).sprint).toBe(FILTER_ANY);
    expect(startFiltersOf(new URLSearchParams('sprint=142')).sprint).toBe('142');
    expect(startFiltersOf(new URLSearchParams('sprint=backlog')).sprint).toBe(SPRINT_BACKLOG);
  });

  test('Given two repositories unchecked, when one is checked again, then only the other stays hidden; a filter back to all leaves the URL', () => {
    const hidden = withRepositoryShown(
      withRepositoryShown(new URLSearchParams(), CHECKOUT.id, false),
      INSTALMENTS.id,
      false,
    );
    expect(startFiltersOf(withRepositoryShown(hidden, CHECKOUT.id, true)).hidden).toEqual([
      INSTALMENTS.id,
    ]);
    expect(withSprint(withSprint(new URLSearchParams(), '142'), FILTER_ANY).toString()).toBe('');
    expect(withSearch(new URLSearchParams('q=fee'), '  ').toString()).toBe('');
  });

  test('Given every filter on, when Clear filters is pressed, then the URL keeps only what is not a filter', () => {
    const params = withCodeHost(
      withSearch(new URLSearchParams('hide=p-checkout&sprint=142'), 'fee'),
      'github',
    );
    expect(clearedFilters(params).toString()).toBe('');
  });
});

describe('the list of Start Workflow', () => {
  const startable = projectTicket({ key: 'PAYX-1' });
  const ofPlan = projectTicket({
    key: 'PAYX-2',
    plan: { id: 'p', title: 'Refunds', position: 1, projectName: 'x' },
  });
  const inBuilder = projectTicket({ key: 'PAYX-3', builder: { id: 'bt-3' } });
  const epic = projectTicket({ key: 'PAYX-4', isEpic: true, issueType: 'Epic' });
  const later = projectTicket({ key: 'PAYX-5', sprint: SPRINT_43, sprints: [SPRINT_43] });

  test('Given tickets in the Builder, an epic, one of a plan and two that can start, when they are listed, then the first two are not, and the one of a plan comes last (04-SCREENS.md)', () => {
    expect(keysOf(listedOf(viewOf([ofPlan, startable, inBuilder, epic, later])))).toEqual([
      'PAYX-1',
      'PAYX-5',
      'PAYX-2',
    ]);
  });

  test('Given a search, a sprint, a code host and a repository unchecked, when the list is filtered, then each narrows it', () => {
    const onGithub = projectTicket({
      key: 'PAYX-6',
      summary: 'Show the fee',
      repositories: [INSTALMENTS],
    });
    const listed = [startable, later, onGithub];
    expect(keysOf(visibleOf(listed, startFiltersOf(new URLSearchParams('q=FEE'))))).toEqual([
      'PAYX-6',
    ]);
    expect(keysOf(visibleOf(listed, startFiltersOf(new URLSearchParams('sprint=143'))))).toEqual([
      'PAYX-5',
    ]);
    expect(
      keysOf(visibleOf(listed, startFiltersOf(new URLSearchParams('codeHost=github')))),
    ).toEqual(['PAYX-6']);
    expect(
      keysOf(visibleOf(listed, startFiltersOf(new URLSearchParams(`hide=${CHECKOUT.id}`)))),
    ).toEqual(['PAYX-6']);
  });

  test('Given a ticket in no sprint, one in a closed sprint and one in the active sprint, when the backlog is chosen, then the first two are in it', () => {
    const none = projectTicket({ key: 'PAYX-7', sprint: null, sprints: [] });
    const closed = projectTicket({ key: 'PAYX-8', sprint: SPRINT_41, sprints: [SPRINT_41] });
    expect(
      keysOf(
        visibleOf([none, closed, startable], startFiltersOf(new URLSearchParams('sprint=backlog'))),
      ),
    ).toEqual(['PAYX-7', 'PAYX-8']);
    expect([sprintNameOf(closed, true), sprintNameOf(startable, true)]).toEqual([
      'Backlog',
      SPRINT_42.name,
    ]);
    expect(sprintNameOf(startable, false)).toBe('');
  });

  test('Given a ticket no repository reads, when every repository is unchecked, then it stays listed', () => {
    const unread = projectTicket({ key: 'PAYX-9', repositories: [MERCHANTS] });
    expect(
      keysOf(visibleOf([unread], startFiltersOf(new URLSearchParams(`hide=${CHECKOUT.id}`)))),
    ).toEqual(['PAYX-9']);
    expect(repositoryNameOf(unread)).toBe(MERCHANTS.name);
  });

  test('Given the key of the URL, when the ticket is chosen, then it is the one listed; a key no longer listed chooses none', () => {
    expect(chosenOf([startable], 'PAYX-1')).toBe(startable);
    expect(chosenOf([startable], 'PAYX-3')).toBeNull();
    expect(chosenOf([startable], null)).toBeNull();
  });
});

describe('the filters the sidebar offers', () => {
  const tickets = [
    projectTicket({ key: 'PAYX-1', repositories: [CHECKOUT] }),
    projectTicket({ key: 'PAYX-2', repositories: [CHECKOUT, MERCHANTS] }),
    projectTicket({ key: 'PAYX-3', repositories: [INSTALMENTS], sprints: [SPRINT_41, SPRINT_43] }),
  ];

  test('Given tickets of two code hosts, when the filters are offered, then All and each code host; the repositories of the one chosen, each with how many it reads', () => {
    const codeHosts = codeHostChoicesOf(tickets);
    expect(codeHosts.map((choice) => choice.label)).toEqual(['All', 'Bitbucket', 'GitHub']);
    expect(showsCodeHostFilter(codeHosts, FILTER_ANY)).toBe(true);
    expect(repositoryChoicesOf(tickets, FILTER_ANY)).toEqual([
      { id: CHECKOUT.id, name: CHECKOUT.name, count: 2 },
      { id: INSTALMENTS.id, name: INSTALMENTS.name, count: 1 },
    ]);
    expect(repositoryChoicesOf(tickets, 'github').map((choice) => choice.id)).toEqual([
      INSTALMENTS.id,
    ]);
  });

  test('Given tickets of one code host, when the filters are offered, then none of code host, unless one is chosen', () => {
    const one = codeHostChoicesOf(tickets.slice(0, 2));
    expect([showsCodeHostFilter(one, FILTER_ANY), showsCodeHostFilter(one, 'github')]).toEqual([
      false,
      true,
    ]);
  });

  test('Given tickets in the active, a next and a closed sprint, when the sprints are offered, then All, the active and the next by name, then the backlog', () => {
    expect(sprintChoicesOf(tickets).map((choice) => choice.label)).toEqual([
      'All',
      SPRINT_42.name,
      SPRINT_43.name,
      'Backlog',
    ]);
    expect(hasSprints([projectTicket({ sprint: null, sprints: [] })])).toBe(false);
  });

  test('Given a section closed on a filter, when its name is read, then it says the choice on, or how many repositories are unchecked; nothing while it lets every ticket through', () => {
    const sprints = sprintChoicesOf(tickets);
    expect([
      chosenLabelOf(sprints, FILTER_ANY),
      chosenLabelOf(sprints, String(SPRINT_43.id)),
    ]).toEqual([null, SPRINT_43.name]);
    const repositories = repositoryChoicesOf(tickets, FILTER_ANY);
    expect([
      hiddenCountOf(repositories, []),
      hiddenCountOf(repositories, [CHECKOUT.id, 'gone']),
    ]).toEqual([0, 1]);
  });
});

describe('the detail of Start Workflow', () => {
  test('Given a ticket, when its facts are said, then its type and its sprint, the sprint left out on a board without', () => {
    expect(ticketFactsOf(projectTicket(), true)).toBe(`Bug · ${SPRINT_42.name}`);
    expect(ticketFactsOf(projectTicket(), false)).toBe('Bug');
  });

  test('Given two resolver slots, one running a session and a planner session, when the slots are said, then 1 of 2 is free; none said until both are read', () => {
    const slots = resolverSlotsOf(
      [
        { type: 'resolver', slots: 2 },
        { type: 'planner', slots: 1 },
      ],
      [
        { actorType: 'resolver', status: 'running', slot: 1 },
        { actorType: 'planner', status: 'running', slot: 1 },
        { actorType: 'resolver', status: 'succeeded', slot: 2 },
      ],
    );
    expect(slotLineOf(slots)).toBe(
      'A resolver takes it when a slot is free. Now: 1 of 2 free. Until you choose your number on Settings › Harness, you have as many as the limit allows.',
    );
    expect(slotLineOf(resolverSlotsOf(undefined, []))).toBe(
      'A resolver takes it when a slot is free.',
    );
  });

  test('Given each way to start, when what happens next is said, then two lines of its own', () => {
    expect([NEXT_STEPS.withPlan.length, NEXT_STEPS.withoutPlan.length]).toEqual([2, 2]);
  });

  test('Given a ticket of a plan, when it is listed, then its row says so and its detail leads to the plan; one that can start says nothing', () => {
    expect(blockedLabelOf({ kind: 'blocked', reason: 'ofPlan' })).toBe(
      'start.blocked.label.ofPlan',
    );
    expect(BLOCKED.ofPlan.link).toBe('plan');
    expect(blockedLabelOf({ kind: 'startable', repositories: [] })).toBeNull();
  });
});
