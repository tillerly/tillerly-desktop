import { describe, expect, test } from 'vitest';
import { projectTicket } from '@/mocks/fixtures/builder';
import { hasNoSource, isReadWhole, matchesOf, unconfiguredOf } from './project-tickets';
import type { ProjectTicketsView } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';

// Proves what Start Workflow says of the projects' sources: no source at all (`hasNoSource`),
// never when every site failed; the projects not read named by reason, in a sentence each, apart by
// their tracker's field where the sentence names it (`unconfiguredOf`, D134); an empty list said only
// once every source was read (`isReadWhole`), and what the list shows (`matchesOf`).
const JIRA_QUERY = {
  tracker: 'jira' as const,
  siteUrl: 'https://acme.atlassian.net',
  query: '((project = "PAYX" AND labels = "checkout-web")) AND issuetype != Epic',
};

// The view read, one Jira query and one ticket unless the case says otherwise.
const view = ({
  queries = [JIRA_QUERY],
  tickets = [projectTicket()],
  unconfigured = [],
  failures = [],
}: Partial<
  Pick<ProjectTicketsView, 'queries' | 'tickets' | 'unconfigured' | 'failures'>
> = {}): ProjectTicketsView => ({
  queries,
  tickets,
  truncated: false,
  accounts: [],
  unconfigured,
  failures,
});

describe('hasNoSource', () => {
  test('Given no enabled project with its ticket source, when the panel reads its tickets, then nothing was read', () => {
    expect(hasNoSource(view({ queries: [], tickets: [] }))).toBe(true);
    expect(hasNoSource(view())).toBe(false);
  });

  test('Given every site failing, when the panel reads its tickets, then it is not said that no project has a source', () => {
    expect(
      hasNoSource(
        view({
          queries: [],
          tickets: [],
          failures: [
            {
              tracker: 'jira',
              siteUrl: 'https://acme.atlassian.net',
              message: 'Jira refused the credential (401)',
            },
          ],
        }),
      ),
    ).toBe(false);
  });
});

describe('unconfiguredOf', () => {
  test('Given enabled projects not read for two reasons, when the panel names them, then each reason present lists its projects in a sentence, with their count, no Tickets first', () => {
    expect(
      unconfiguredOf(
        view({
          unconfigured: [
            { id: 'a', name: 'acme-worker', reason: 'noSite', ticketsKey: null },
            { id: 'b', name: 'acme-web', reason: 'noTickets', ticketsKey: null },
            { id: 'c', name: 'acme-api', reason: 'noTickets', ticketsKey: null },
          ],
        }),
      ),
    ).toEqual([
      { reason: 'noTickets', word: null, names: 'acme-web and acme-api', count: 2 },
      { reason: 'noSite', word: null, names: 'acme-worker', count: 1 },
    ]);
    expect(unconfiguredOf(view({ unconfigured: [] }))).toEqual([]);
  });

  test('Given projects whose Tickets name no project, one of another form, or one their tracker could not read, when the panel names them, then each is its own sentence, after the connectors’ and before the filters that read none', () => {
    expect(
      unconfiguredOf(
        view({
          unconfigured: [
            { id: 'a', name: 'acme-ledger', reason: 'readsNoTicket', ticketsKey: null },
            { id: 'b', name: 'acme-shop', reason: 'notRead', ticketsKey: null },
            { id: 'c', name: 'acme-api', reason: 'badTicketsKey', ticketsKey: null },
            { id: 'd', name: 'acme-web', reason: 'noTicketsKey', ticketsKey: null },
          ],
        }),
      ).map((group) => group.reason),
    ).toEqual(['noTicketsKey', 'badTicketsKey', 'notRead', 'readsNoTicket']);
  });

  test('Given projects on Jira and on GitHub whose filters read none, when the panel names them, then each tracker’s are their own sentence, naming what it reads its tickets in; a word the bundle lacks says a project key', () => {
    expect(
      unconfiguredOf(
        view({
          unconfigured: [
            { id: 'a', name: 'acme-ledger', reason: 'readsNoTicket', ticketsKey: null },
            { id: 'b', name: 'acme-shop', reason: 'readsNoTicket', ticketsKey: 'repository' },
            { id: 'c', name: 'acme-api', reason: 'readsNoTicket', ticketsKey: 'unknown-word' },
          ],
        }),
      ),
    ).toEqual([
      { reason: 'readsNoTicket', word: 'projectKey', names: 'acme-ledger and acme-api', count: 2 },
      { reason: 'readsNoTicket', word: 'repository', names: 'acme-shop', count: 1 },
    ]);
  });
});

describe('unconfiguredOf, for a reason whose sentence names no field', () => {
  test('Given projects on Jira and on GitHub not read for a reason whose sentence names no field, when the panel names them, then they are one sentence', () => {
    expect(
      unconfiguredOf(
        view({
          unconfigured: [
            { id: 'a', name: 'acme-ledger', reason: 'noSite', ticketsKey: null },
            { id: 'b', name: 'acme-shop', reason: 'noSite', ticketsKey: 'repository' },
          ],
        }),
      ),
    ).toEqual([{ reason: 'noSite', word: null, names: 'acme-ledger and acme-shop', count: 2 }]);
  });
});

describe('matchesOf', () => {
  const UNREAD = [{ id: 'a', name: 'acme-web', reason: 'noSite' as const, ticketsKey: null }];

  test.each([
    ['nothing listed with a project not read', 'unread', 0, 0, UNREAD],
    ['nothing listed, every source read', 'none', 0, 0, []],
    ['tickets listed, the filters hiding every one', 'noMatch', 3, 0, []],
    ['tickets listed and shown', 'rows', 3, 2, UNREAD],
  ] as const)(
    'Given %s, then the list shows: %s',
    (_case, shows, listed, visible, unconfigured) => {
      expect(
        matchesOf({ listed, visible, view: view({ unconfigured: Array.from(unconfigured) }) }),
      ).toBe(shows);
    },
  );
});

describe('isReadWhole', () => {
  test.each([
    ['nothing failed nor left unread', [], [], true],
    [
      'a site that did not answer',
      [{ tracker: 'jira' as const, siteUrl: 'https://acme.atlassian.net', message: 'down' }],
      [],
      false,
    ],
    [
      'a project not read',
      [],
      [{ id: 'a', name: 'acme-web', reason: 'noSite' as const, ticketsKey: null }],
      false,
    ],
  ])(
    'Given %s, then an empty list says nothing can start: %s',
    (_case, failures, unconfigured, whole) => {
      expect(isReadWhole(view({ failures, unconfigured }))).toBe(whole);
    },
  );
});
