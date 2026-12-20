import { describe, expect, test } from 'vitest';
import {
  branchLineOf,
  canSwitch,
  logsCellOf,
  projectLocation,
  rowLineOf,
  ticketsCellOf,
} from './project-row';
import { DATADOG_LOGS, JIRA_TICKETS, projectView } from '@/mocks/fixtures/workspace';

// What a project's row says, without a DOM: its Tickets cell — the connector and the filter, or
// what needs the member (no Tickets, no project read, a key shared without a label) —; its Logs
// cell; whether its switch works for a repository gone from the folder; what git told of it; the
// line under its name (its repository on its code host, then chosen, detected, none, not in the
// folder).
const CHECKOUT = projectView();

describe('ticketsCellOf', () => {
  test('Given a project with its tickets, when its row is read, then it names the connector and the filter', () => {
    expect(ticketsCellOf(CHECKOUT, [CHECKOUT])).toEqual({
      cell: 'set',
      values: { name: 'Jira', projectKey: 'PAYX', label: '' },
    });
    expect(
      ticketsCellOf(
        projectView({
          connectors: {
            tickets: {
              connectorId: JIRA_TICKETS.connectorId,
              connectorKey: JIRA_TICKETS.connectorKey,
              name: JIRA_TICKETS.name,
              tracker: JIRA_TICKETS.tracker,
              siteUrl: JIRA_TICKETS.siteUrl,
              ticketUrlTemplate: JIRA_TICKETS.ticketUrlTemplate,
              projectKey: JIRA_TICKETS.projectKey,
              label: 'checkout',
            },
            documentation: null,
            logs: null,
          },
        }),
        [CHECKOUT],
      ),
    ).toEqual({
      cell: 'setWithLabel',
      values: { name: 'Jira', projectKey: 'PAYX', label: 'checkout' },
    });
  });

  test('Given an enabled project with no tickets, when its row is read, then it asks for them; a disabled one says nothing', () => {
    const none = { tickets: null, documentation: null, logs: null };
    expect(ticketsCellOf(projectView({ connectors: none }), []).cell).toBe('missing');
    expect(ticketsCellOf(projectView({ connectors: none, enabled: false }), []).cell).toBe('none');
  });

  test('Given a project whose Tickets name no project — its tracker reads none for its repository —, when its row is read, then it names the connector and asks for one', () => {
    const tickets = JIRA_TICKETS;
    const noKey = projectView({
      connectors: {
        tickets: {
          connectorId: tickets.connectorId,
          connectorKey: tickets.connectorKey,
          name: tickets.name,
          tracker: tickets.tracker,
          siteUrl: tickets.siteUrl,
          ticketUrlTemplate: tickets.ticketUrlTemplate,
          projectKey: null,
          label: null,
        },
        documentation: null,
        logs: null,
      },
    });

    expect(ticketsCellOf(noKey, [noKey])).toEqual({
      cell: 'noKey',
      values: { name: 'Jira', projectKey: '', label: '' },
    });
  });

  test('Given an enabled project without a label, on the project key another enabled project reads, when its row is read, then it asks for a label; disabled, it reads nothing and says nothing', () => {
    const worker = projectView({ id: 'project-worker', name: 'acme-worker' });

    expect(ticketsCellOf(CHECKOUT, [CHECKOUT, worker]).cell).toBe('readsAll');
    expect(ticketsCellOf(projectView({ enabled: false }), [CHECKOUT, worker]).cell).toBe('set');
  });
});

describe('canSwitch', () => {
  test('Given a repository gone from the folder and disabled, when it is asked, then it cannot be enabled', () => {
    expect(canSwitch(projectView({ present: false, enabled: false }))).toBe(false);
  });

  test('Given a repository gone from the folder but still enabled, when it is asked, then it can still be turned off', () => {
    expect(canSwitch(projectView({ present: false, enabled: true }))).toBe(true);
  });

  test('Given a disabled repository in the folder, when it is asked, then it can be enabled', () => {
    expect(canSwitch(projectView({ enabled: false }))).toBe(true);
  });
});

describe('projectLocation', () => {
  test('Given what git told of a repository, when the configuration shows it, then it is its folder, its base branch and its remote repository, the ones it has', () => {
    expect(projectLocation(CHECKOUT)).toEqual([
      '/Users/you/projects/acme-loan-checkout-web',
      'develop',
      'acme/acme-loan-checkout-web',
    ]);
    expect(projectLocation(projectView({ baseBranch: null, codeHostRepo: null }))).toEqual([
      '/Users/you/projects/acme-loan-checkout-web',
    ]);
  });
});

describe('branchLineOf', () => {
  test('Given a base branch its member chose, one detected, none, or a repository gone from the folder, when its line is read, then it says which', () => {
    expect(branchLineOf(projectView({ chosenBaseBranch: 'release/9' }))).toEqual({
      line: 'chosen',
      name: 'release/9',
    });
    expect(branchLineOf(CHECKOUT)).toEqual({ line: 'detected', name: 'develop' });
    expect(branchLineOf(projectView({ detectedBaseBranch: null }))).toEqual({
      line: 'none',
      name: '',
    });
    expect(branchLineOf(projectView({ present: false, chosenBaseBranch: 'release/9' })).line).toBe(
      'notPresent',
    );
  });
});

describe('rowLineOf', () => {
  test('Given a project on its code host, when the line under its name is read, then it names the repository, owner and name, before the base branch; one on no code host, the base branch alone', () => {
    expect(rowLineOf(CHECKOUT)).toBe('acme/acme-loan-checkout-web · develop · default');
    expect(rowLineOf(projectView({ codeHostRepo: null }))).toBe('develop · default');
    expect(rowLineOf(projectView({ codeHostRepo: 'globex/acme-loan-checkout-web' }))).toBe(
      'globex/acme-loan-checkout-web · develop · default',
    );
  });
});

describe('logsCellOf', () => {
  test('Given a project with a Logs connector, and one without, when the cell is read, then it names the connector, or says none', () => {
    expect(
      logsCellOf(
        projectView({ connectors: { tickets: null, documentation: null, logs: DATADOG_LOGS } }),
      ),
    ).toEqual({ cell: 'set', name: 'Datadog' });
    expect(logsCellOf(CHECKOUT)).toEqual({ cell: 'none', name: '' });
  });
});
