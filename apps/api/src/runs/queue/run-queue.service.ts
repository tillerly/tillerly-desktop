import { Injectable } from '@nestjs/common';
import { assertFound, assertNoRefusal } from '../../common/assert';
import { OwnershipUtils } from '../../tenancy/utils/ownership.utils';
import type { ActorType } from '../../actors/actors.types';
import { RunDispatchService } from '../dispatch/run-dispatch.service';
import { RunLifecycleRepository } from '../run-lifecycle.repository';
import { RUN_ENDINGS } from '@tillerly/runner/protocol/runs/runs.constants';
import { SLOTS_OF } from './queue.constants';
import { LeastBusySlotsUtils } from './utils/least-busy-slots.utils';
import { ProjectsService } from '../../projects/projects.service';
import {
  ActorNotConfigured,
  PlanAlreadyPublishing,
  RunNotFound,
  TriageAlreadyActive,
  RunNotYours,
} from '../runs.errors';
import type { RunActor, RunReassignment } from '../runs.interface';
import type {
  ActiveSlotQuery,
  EnqueueInput,
  FollowUpTicket,
  ImplementationInput,
  LeastBusyInput,
} from './queue.interface';
import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import { TriageRequestRulesUtils } from './utils/triage-request-rules.utils';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import type { TicketRef } from '../../work/work.interface';
import { DateFormatUtils } from '../../common/utils/date-format.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { RunDispatchLoopService } from './run-dispatch-loop.service';
import { RunQueueRepository } from './run-queue.repository';
import type { QueuedRunView, RunTrigger } from '../runs.types';

// The queue's use cases: what queues a session — by its schedule, by hand, for a plan, for a ticket
// — and what cancels one. Each path that queues kicks the dispatcher (RunDispatchLoopService).
@Injectable()
export class RunQueueService {
  constructor(
    private readonly queue: RunQueueRepository,
    private readonly lifecycle: RunLifecycleRepository,
    private readonly loop: RunDispatchLoopService,
    private readonly dispatcher: RunDispatchService,
    private readonly projects: ProjectsService,
    private readonly triageRules: TriageRequestRulesUtils,
    private readonly ownership: OwnershipUtils,
    private readonly leastBusy: LeastBusySlotsUtils,
    private readonly dates: DateFormatUtils,
    private readonly optional: OptionalUtils,
  ) {}

  // Queues one run per slot of the actor on the project: the triage, or every enabled resolver. A
  // slot that already has a queued or running run on the project is skipped: the insert is refused
  // by the database (runs_one_active_per_slot_key), never read first — the schedule and Run triage
  // at the same instant queue one. The scheduler calls it, and reads only the configurations of
  // enabled projects.
  async enqueue({ owner, projectId, actorType, trigger }: EnqueueInput): Promise<QueuedRunView[]> {
    const actor = await this.actorOf(actorType, owner);
    const created: QueuedRunView[] = [];
    for (const slot of SLOTS_OF[actorType](actor.configuration.instances)) {
      const run = await this.lifecycle.createOnFreeSlot({
        owner,
        projectId,
        actorId: actor.id,
        slot,
        trigger,
      });
      created.push(...this.optional.listOf(run));
    }
    this.loop.kick();
    return created;
  }

  // Run triage on a project: queued by hand whatever its schedule, one at a time per project
  // — the one already queued or running is named in the refusal, who started it and when.
  async enqueueTriage(projectId: string, owner: OwnerRef): Promise<QueuedRunView> {
    const project = await this.projects.getRecord(owner, projectId);
    assertNoRefusal(
      this.triageRules.refusalOf({
        name: project.name,
        enabled: project.enabled,
        hasLogs: project.connectors.logs !== null,
      }),
    );
    const actor = await this.actorOf('triage', owner);
    const slot = { actorId: actor.id, slot: 1, projectId };
    const run =
      (await this.lifecycle.createOnFreeSlot({ ...slot, owner, trigger: 'manual' })) ??
      (await this.refuseActiveTriage(project.name, slot));
    this.loop.kick();
    return run;
  }

  // A turn of the planner on a plan. The messages sent while a turn is queued join it.
  async enqueuePlanTurn(planId: string, owner: OwnerRef): Promise<QueuedRunView> {
    const actor = await this.actorOf('planner', owner);
    const run =
      (await this.queue.findQueuedTurn(owner, planId, actor.id)) ??
      (await this.lifecycle.create({
        owner,
        planId,
        actorId: actor.id,
        slot: 1,
        trigger: 'manual',
      }));
    this.loop.kick();
    return run;
  }

  async enqueuePublish(planId: string, owner: OwnerRef): Promise<QueuedRunView> {
    const actor = await this.actorOf('publisher', owner);
    assertNoRefusal(
      (await this.queue.hasActiveForPlan(owner, planId, actor.id))
        ? new PlanAlreadyPublishing()
        : null,
    );
    const run = await this.lifecycle.create({
      owner,
      planId,
      actorId: actor.id,
      slot: 1,
      trigger: 'manual',
    });
    this.loop.kick();
    return run;
  }

  // A resolver session that implements one planned ticket, on the least busy resolver.
  async enqueueImplementation({
    owner,
    projectId,
    planTicketId,
    trigger,
  }: ImplementationInput): Promise<QueuedRunView> {
    return (
      (await this.queue.findActiveForPlanTicket(owner, planTicketId)) ??
      this.enqueueOnLeastBusyResolver({ owner, projectId, planTicketId, trigger })
    );
  }

  // A resolver session that goes back to a ticket, on the resolver that holds it: it answers the new
  // comments on its pull request, or resumes it after a human answered. One waits per ticket
  // (D60): asked while one is queued, it is that one, which reads what is new when it starts. Each
  // ticket queues its own, and the dispatch runs a resolver's one at a time (busySlots).
  async enqueueFollowUp(ticket: FollowUpTicket, trigger: RunTrigger): Promise<QueuedRunView> {
    const actor = await this.actorOf('resolver', ticket.owner);
    const run = await this.lifecycle.queueFollowUp({
      owner: ticket.owner,
      projectId: ticket.projectId,
      actorId: actor.id,
      slot: ticket.slot,
      trigger,
      followUpTicketId: ticket.id,
    });
    this.loop.kick();
    return run;
  }

  // Stop or Cancel on the dashboard: by the session's owner only, an organization admin
  // included. A run of another organization is not found (D40). A run's owner changes with Reassign
  // (D59), which moves only queued runs: the cancel of a queued one holds its owner.
  async cancelOwn(viewer: OwnerRef, runId: string): Promise<void> {
    const run = await this.queue.findStatus(viewer, runId);
    assertNoRefusal(
      this.ownership.refusalOf(
        { ownerId: run?.ownerId ?? null, viewer },
        { missing: () => new RunNotFound(runId), another: () => new RunNotYours(runId) },
      ),
    );
    await this.endOwn(viewer, runId, run?.status);
  }

  // A run of another organization is not found (D40).
  async cancel(tenant: TenantRef, runId: string): Promise<void> {
    const run = assertFound(
      await this.queue.findStatus(tenant, runId),
      () => new RunNotFound(runId),
    );
    await this.end(runId, run.status, () =>
      this.lifecycle.cancel(tenant, runId, RUN_ENDINGS.cancelled, new Date()),
    );
  }

  // The member's resolvers that work given to them goes to, one per piece of work, the least busy
  // first. Read in the transaction open in the call.
  async leastBusyResolvers(owner: OwnerRef, count: number): Promise<number[]> {
    return this.leastBusyOf(owner, await this.actorOf('resolver', owner), count);
  }

  // A plan's queued sessions moving with it to another member (Reassign): the next dispatch hands
  // them to the new owner's Runner. The queue's own write, which another module asks for here (one
  // module writes one table).
  async reassignQueued(reassignment: RunReassignment): Promise<void> {
    await this.queue.reassignQueued(reassignment);
  }

  // The sessions of a plan its owner discards, each still theirs: a Reassign moved the queued ones of
  // a plan no longer theirs to its new owner, who keeps them.
  async cancelPlanRuns(owner: OwnerRef, planId: string): Promise<void> {
    for (const id of await this.queue.activeIdsOfPlan(owner, planId)) {
      await this.endOwn(owner, id, (await this.queue.findStatus(owner, id))?.status);
    }
  }

  // The sessions of a plan ticket's implementation, in its organization: the ones that have not
  // claimed it yet (the claimed ones are the resolvers' ticket's, cancelTicketRuns).
  async cancelPlanTicketRuns(tenant: TenantRef, planTicketId: string): Promise<void> {
    for (const id of await this.queue.activeIdsOfPlanTicket(tenant, planTicketId)) {
      await this.cancel(tenant, id);
    }
  }

  // The owner's sessions of a resolvers' ticket, in its organization.
  async cancelTicketRuns(owner: OwnerRef, ref: TicketRef): Promise<void> {
    for (const id of await this.queue.activeIdsOfTicket(owner, ref)) {
      await this.cancel(owner, id);
    }
  }

  // Stop now (D204): every session of the person running, in every tenant of theirs — asked once their
  // pause is written, so that none starts after it. The ones the dispatch holds are stopped on their
  // Runner, one being started never reaching it; any other running — its Runner not back since the API
  // started — ends with the write. The queued ones stay queued.
  async stopRunning(owners: readonly OwnerRef[]): Promise<void> {
    const stopped = new Set(this.dispatcher.stopOf(owners));
    const left = (await this.queue.runningOf(owners)).filter(({ id }) => !stopped.has(id));
    for (const { owner, id } of left) {
      await this.endOwn(owner, id, 'running');
    }
  }

  // A dispatch pass, for another module whose write freed or moved sessions (a Reassign).
  dispatch(): Promise<void> {
    return this.loop.dispatch();
  }

  // The triage that held the slot when Run triage was refused, read after the refusal: it may have
  // ended since, and is then named as just started.
  private async refuseActiveTriage(name: string, slot: ActiveSlotQuery): Promise<never> {
    const active = await this.queue.findActiveOnSlot(slot);
    const now = new Date();
    throw new TriageAlreadyActive(
      name,
      active?.trigger ?? 'manual',
      this.dates.agoOf(active?.since ?? now, now),
    );
  }

  private async enqueueOnLeastBusyResolver(input: LeastBusyInput): Promise<QueuedRunView> {
    const actor = await this.actorOf('resolver', input.owner);
    const [slot = 1] = await this.leastBusyOf(input.owner, actor, 1);
    const run = await this.lifecycle.create({ ...input, actorId: actor.id, slot });
    this.loop.kick();
    return run;
  }

  private async leastBusyOf(owner: OwnerRef, actor: RunActor, count: number): Promise<number[]> {
    return this.leastBusy.pick(
      SLOTS_OF.resolver(actor.configuration.instances),
      await this.queue.loadBySlot(owner, actor.id),
      count,
    );
  }

  // A running run is stopped on its Runner, which reports how it ended; any other ends with the write.
  private async endOwn(owner: OwnerRef, runId: string, status: RunStatus | undefined) {
    await this.end(runId, status, () =>
      this.lifecycle.cancelOwn(owner, runId, RUN_ENDINGS.cancelled, new Date()),
    );
  }

  private async end(
    runId: string,
    status: RunStatus | undefined,
    write: () => Promise<void>,
  ): Promise<void> {
    if (status === 'running' && this.dispatcher.stop(runId)) {
      return;
    }
    await write();
    // Read queued, and started before the write: it ended with the write, and its job is stopped. The
    // dispatch holds a run from before it starts, so a run started meanwhile is always held here.
    this.dispatcher.stop(runId);
  }

  // The actor with what runs of it for the member the run is for (D58).
  private async actorOf(type: ActorType, owner: OwnerRef): Promise<RunActor> {
    return assertFound(await this.queue.findActor(type, owner), () => new ActorNotConfigured(type));
  }
}
