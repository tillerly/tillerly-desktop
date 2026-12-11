import type { PeriodWindow } from '../common/common.interface';
import type { RunBlockedCode } from '../runs/runs.types';
import type { RunWaitAt, TicketMergeAt } from './domain-events.interface';
import type { PendingDomainEvent } from './domain-events.interface';
import type { TenantRef } from '../tenancy/tenancy.interface';
import type { DomainEventName } from './domain-events.types';

// The outbox, as the dispatcher reads it. Producers append through `PrismaDomainEventWriter`,
// inside the transaction of their own write.
export abstract class DomainEventRepository {
  // The events not handled yet whose id is above `after`, oldest first, at most `limit`.
  abstract pending(after: number, limit: number): Promise<PendingDomainEvent[]>;

  // The events about one Jira key, newest first, at most `limit`: a ticket's timeline.
  // The events of a subject in an organization, newest first: two organizations may share a key.
  abstract bySubject(
    tenant: TenantRef,
    subjectKey: string,
    limit: number,
  ): Promise<PendingDomainEvent[]>;

  // The events of those names about one Jira key in an organization, newest first, at most `limit`:
  // a Builder ticket's timeline, which shows only the names it lists.
  abstract timeline(
    tenant: TenantRef,
    subjectKey: string,
    names: readonly DomainEventName[],
    limit: number,
  ): Promise<PendingDomainEvent[]>;

  // The organization's tickets merged in the window, by TicketStatusChanged (Outcomes), held by
  // domain_events_tenant_id_name_created_at_idx.
  abstract ticketMergesWithin(tenant: TenantRef, window: PeriodWindow): Promise<TicketMergeAt[]>;

  // The organization's runs' waits of that RunBlocked code that began in the window: each from the
  // first block of the code — two in a row are one wait — with the run's next block of another code,
  // if one came (Outcomes, D150).
  abstract waitsWithin(
    tenant: TenantRef,
    window: PeriodWindow,
    code: RunBlockedCode,
  ): Promise<RunWaitAt[]>;

  // When the organization's first event of a name was written; null when none was.
  abstract firstNamed(tenant: TenantRef, name: DomainEventName): Promise<Date | null>;

  // Every listener handled them. Marking an event twice changes nothing.
  abstract markHandled(ids: number[], at: Date): Promise<void>;
}
