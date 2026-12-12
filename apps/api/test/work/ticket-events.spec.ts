import { describe, expect, test } from 'vitest';
import { TicketMapper } from '../../src/work/tickets/ticket.mapper';
import { BuildStateUtils } from '../../src/work/builds/utils/build-state.utils';
import { PlannedTicketUtils } from '../../src/work/tickets/utils/planned-ticket.utils';
import { TicketEventsUtils } from '../../src/work/tickets/utils/ticket-events.utils';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// `TicketEventsUtils.statusAnnounced` — every ticket a write changed announced when it set a
// status, none otherwise —, and the two events of `TicketMapper`: a status change, the ticket's key
// its subject and its organization the event's, and a new head commit carrying the commit.
//
// Like `closure.spec.ts`, it builds `CodeHostsService` with the real `RepositoryUrlUtils` (D164).

const events = new TicketEventsUtils();
const mapper = new TicketMapper(
  new TicketSessionsUtils(),
  new BuildStateUtils(),
  new PlannedTicketUtils(new TicketBranchUtils()),
  new CodeHostsService([], new RepositoryUrlUtils()),
  new OwnerUtils(),
  new OptionalUtils(),
);
const ticket = {
  id: 't1',
  tenantId: 'organization-1',
  projectId: 'p1',
  key: 'PAY-7',
  status: 'pr_open' as const,
};

describe('TicketEventsUtils.statusAnnounced', () => {
  test('Given a write that set a status, when it is announced, then every ticket it changed is', () => {
    expect(events.statusAnnounced(1, 'merged')).toBe(1);
    expect(events.statusAnnounced(0, 'merged')).toBe(0);
  });

  test('Given a write that set no status, when it is announced, then nothing is', () => {
    expect(events.statusAnnounced(1, undefined)).toBe(0);
  });
});

describe('TicketMapper events', () => {
  test('Given a ticket, when its status change is mapped, then the Jira key is the subject and its organization the event’s', () => {
    expect(mapper.toStatusChanged(ticket)).toEqual({
      subjectKey: 'PAY-7',
      tenantId: 'organization-1',
      event: {
        name: 'TicketStatusChanged',
        payload: { ticketId: 't1', projectId: 'p1', status: 'pr_open' },
      },
    });
  });

  test('Given a ticket, when its new head commit is mapped, then the event carries the commit', () => {
    expect(mapper.toHeadCommitChanged(ticket, 'abc123')).toEqual({
      subjectKey: 'PAY-7',
      tenantId: 'organization-1',
      event: {
        name: 'HeadCommitChanged',
        payload: { ticketId: 't1', projectId: 'p1', commit: 'abc123' },
      },
    });
  });
});
