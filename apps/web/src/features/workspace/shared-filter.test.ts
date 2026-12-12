import { describe, expect, test } from 'vitest';
import { sharedWithOf, type TicketFilterRef } from './shared-filter';
import { JIRA_TICKETS, projectView } from '@/mocks/fixtures/workspace';

// `sharedWithOf`, the other enabled projects a filter without a label reads the tickets of: named
// whatever their label and the case of the key; nothing for a filter with a label or not filled;
// never the project itself, a disabled one, another key or another site.
const ON_PAYX: TicketFilterRef = {
  projectId: 'project-checkout',
  connectorId: JIRA_TICKETS.connectorId,
  projectKey: 'PAYX',
  label: '',
};

const tickets = (change: Partial<typeof JIRA_TICKETS>) => ({
  tickets: { ...JIRA_TICKETS, ...change },
  documentation: null,
  logs: null,
});

const WORKER = projectView({ id: 'project-worker', name: 'acme-worker' });
const LABELLED = projectView({
  id: 'project-api',
  name: 'acme-api',
  connectors: tickets({ label: 'api' }),
});

describe('sharedWithOf', () => {
  test('Given a filter without a label, when other enabled projects read the same key on the same site, then it names them, whatever their label and the case of the key', () => {
    expect(sharedWithOf({ ...ON_PAYX, projectKey: ' payx ' }, [WORKER, LABELLED])).toEqual([
      'acme-worker',
      'acme-api',
    ]);
  });

  test('Given a filter with a label, or not filled yet, when it is read, then it shares nothing', () => {
    expect(sharedWithOf({ ...ON_PAYX, label: 'checkout' }, [WORKER])).toEqual([]);
    expect(sharedWithOf({ ...ON_PAYX, projectKey: ' ' }, [WORKER])).toEqual([]);
    expect(sharedWithOf({ ...ON_PAYX, connectorId: '' }, [WORKER])).toEqual([]);
  });

  test('Given the project itself, a disabled one, another key or another site, when the filter is read, then none of them is named', () => {
    const others = [
      projectView({ name: 'itself' }),
      projectView({ id: 'project-off', name: 'off', enabled: false }),
      projectView({
        id: 'project-other',
        name: 'other',
        connectors: tickets({ projectKey: 'OPS' }),
      }),
      projectView({
        id: 'project-lending',
        name: 'lending',
        connectors: tickets({ connectorId: 'connector-lending' }),
      }),
    ];
    expect(sharedWithOf(ON_PAYX, others)).toEqual([]);
  });
});
