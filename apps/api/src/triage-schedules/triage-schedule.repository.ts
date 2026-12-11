import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import type { DueTriage, TriageScheduleRecord } from './triage-schedules.interface';

// The members' triage schedules of their projects (D39), as the scheduler, a deactivation and a
// triage's window read and write them. The schedule a change of a project sets is written by
// Workspace, in the transaction of that change (Against the standards, documents/triage.md).
export abstract class TriageScheduleRepository {
  // The organizations with a triage schedule due: the scheduler runs in these only.
  abstract tenantsWithDue(now: Date): Promise<TenantRef[]>;

  // The members' triage schedules whose next run is due, on the enabled projects still in the
  // folder: the resolvers are not scheduled (the Builder starts them).
  abstract due(tenant: TenantRef, now: Date): Promise<DueTriage[]>;

  abstract scheduleNext(tenant: TenantRef, scheduleId: string, at: Date): Promise<void>;

  // Every triage schedule of the member off, keeping its interval and window (a deactivation).
  // Joins the transaction open in the call.
  abstract turnOffTriagesOf(owner: OwnerRef): Promise<void>;

  // The member's triage schedule of a project: null when they never set one.
  abstract find(owner: OwnerRef, projectId: string): Promise<TriageScheduleRecord | null>;
}
