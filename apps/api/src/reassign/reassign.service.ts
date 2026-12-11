import { Injectable } from '@nestjs/common';
import { assertAffected, assertFoundOr, assertNoRefusal } from '../common/assert';
import { BuilderService } from '../builder/builder.service';
import type { CurrentMember } from '../members/members.interface';
import { MembersService } from '../members/members.service';
import { MemberRolesUtils } from '../members/utils/member-roles.utils';
import type { PlanRecord } from '../plans/plans.interface';
import { PlanQueriesService } from '../plans/plan-queries.service';
import { PlansService } from '../plans/plans.service';
import { Transactions } from '../prisma/transactions';
import { ProjectQueriesService } from '../projects/project-queries.service';
import { RunnerPresenceService } from '../runners/runner-presence.service';
import { RunQueueService } from '../runs/queue/run-queue.service';
import { RunQueriesService } from '../runs/views/run-queries.service';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import { HumanActionsService } from '../work/human-actions/human-actions.service';
import { TicketQueriesService } from '../work/tickets/ticket-queries.service';
import { PlanReassignedMeanwhile } from './reassign.errors';
import type { PlanOpenWork, ReassignNames, ReassignRead } from './reassign.interface';
import { ReassignMapper } from './reassign.mapper';
import type { ReassignBody, PlanAssigneesView } from './reassign.types';
import { AssigneeRulesUtils } from './utils/assignee-rules.utils';
import { OpenWorkUtils } from './utils/open-work.utils';
import { ProjectMovesUtils } from './utils/project-moves.utils';
import { ReassignSlotsUtils } from './utils/reassign-slots.utils';
import type { MemberView } from '../members/members.types';

// Reassign (D59): a plan moves to another member with everything open of it — its Builder tickets
// not yet merged or cancelled with their resolvers' tickets, its open human actions, its queued
// sessions — in one transaction (D46), each module writing its own rows, and each row onto the
// new owner's project of its repository. Asked by its owner, an admin of a team they are in or
// an organization admin, to a member of a team the work goes through; refused while one
// of its sessions runs.
@Injectable()
export class ReassignService {
  constructor(
    private readonly transactions: Transactions,
    private readonly plans: PlansService,
    private readonly planQueries: PlanQueriesService,
    private readonly builder: BuilderService,
    private readonly tickets: TicketQueriesService,
    private readonly humanActions: HumanActionsService,
    private readonly runs: RunQueriesService,
    private readonly queue: RunQueueService,
    private readonly projects: ProjectQueriesService,
    private readonly members: MembersService,
    private readonly presence: RunnerPresenceService,
    private readonly roles: MemberRolesUtils,
    private readonly rules: AssigneeRulesUtils,
    private readonly projectMoves: ProjectMovesUtils,
    private readonly slots: ReassignSlotsUtils,
    private readonly work: OpenWorkUtils,
    private readonly mapper: ReassignMapper,
  ) {}

  // What its dialog reads when it opens: what moves, whether a session of it runs, and who can
  // take it — a member who lacks a repository of it listed with the ones they lack.
  async assignees(viewer: CurrentMember, planId: string): Promise<PlanAssigneesView> {
    const { plan, members, owner } = await this.read(viewer, planId);
    assertNoRefusal(
      this.rules.allowedRefusalOf({
        title: plan.title,
        allowed: this.allowed(viewer, plan, owner),
      }),
    );
    const work = await this.openWork(plan);
    const referenced = this.projectMoves.referencedOf({
      work,
      projects: await this.projects.allRecords(plan.owner),
    });
    const eligible = this.rules.eligibleOf({ viewer, ownerId: plan.owner.memberId, members });
    const targets = await this.projects.recordsOfMembers(
      viewer,
      eligible.map(({ member }) => member.id),
    );
    const connected = await this.presence.connectedMembersOf(
      viewer,
      eligible.map(({ member }) => member.id),
    );
    const assignees = eligible.map((assignee) => {
      const { missing } = this.projectMoves.movesOf(
        referenced,
        targets.filter((project) => project.memberId === assignee.member.id),
      );
      return this.mapper.toAssignee(assignee, connected.has(assignee.member.id), missing);
    });
    return this.mapper.toPlanAssignees(
      plan,
      this.work.movesOf(work),
      this.work.running(work),
      assignees,
    );
  }

  // Who asks and who takes it are checked on the plan read before; in the transaction the plan is read
  // again while it is still its owner's, and its work with it, so that what moves is what is there as
  // it moves: a session started meanwhile refuses it, one queued meanwhile moves with it, and a
  // Reassign that moved it first refuses this one.
  async reassign(viewer: CurrentMember, planId: string, { memberId }: ReassignBody): Promise<void> {
    const { plan, members, owner } = await this.read(viewer, planId);
    const assignee = members.find((member) => member.id === memberId);
    const eligible = this.rules.eligibleOf({ viewer, ownerId: plan.owner.memberId, members });
    assertNoRefusal(
      this.rules.refusalOf({
        title: plan.title,
        ownerId: plan.owner.memberId,
        ownerName: owner?.name ?? '',
        assigneeId: memberId,
        assigneeName: assignee?.name ?? null,
        allowed: this.allowed(viewer, plan, owner),
        eligible: eligible.some((candidate) => candidate.member.id === memberId),
      }),
    );
    const to = { tenantId: viewer.tenantId, memberId };
    await this.transactions.run(() =>
      this.move(plan, to, { fromName: owner?.name ?? '', toName: assignee?.name ?? '' }),
    );
    void this.queue.dispatch();
  }

  // A plan no longer its owner's when read again is gone (PLAN_NOT_FOUND), else reassigned meanwhile.
  private async move(read: PlanRecord, to: OwnerRef, names: ReassignNames): Promise<void> {
    const plan = await assertFoundOr(
      await this.planQueries.ofOwner(read.owner, read.id),
      async () => {
        await this.plans.getOrThrow(read.owner, read.id);
        return new PlanReassignedMeanwhile(read.title);
      },
    );
    const work = await this.openWork(plan);
    const moves = this.projectMoves.movesOf(
      this.projectMoves.referencedOf({
        work,
        projects: await this.projects.allRecords(plan.owner),
      }),
      await this.projects.records(to),
    );
    assertNoRefusal(
      this.rules.moveRefusalOf({
        title: plan.title,
        assigneeName: names.toName,
        running: this.work.running(work),
        missing: moves.missing,
        chosenBranches: plan.tickets
          .map((ticket) => ticket.branch)
          .filter((branch): branch is string => branch !== null),
      }),
    );
    const slots = this.slots.slotsOf({
      tickets: work.deliveryTickets,
      actions: work.humanActions,
      runs: work.runs,
      picks: await this.queue.leastBusyResolvers(
        to,
        work.deliveryTickets.length + work.humanActions.length + work.runs.length,
      ),
    });
    const change = { from: plan.owner, to, projectIds: moves.projectIds };
    assertAffected(
      await this.planQueries.reassign({ ...change, planId: plan.id }),
      () => new PlanReassignedMeanwhile(plan.title),
    );
    await this.builder.reassign({ ...change, planId: plan.id, ...names });
    await this.tickets.reassign({ ...change, slots: slots.tickets });
    await this.humanActions.reassign({
      ...change,
      keys: this.work.keysOf(plan),
      slots: slots.keys,
    });
    await this.queue.reassignQueued({ ...change, slots: slots.runs });
  }

  private async read(viewer: CurrentMember, planId: string): Promise<ReassignRead> {
    const plan = await this.plans.getOrThrow(viewer, planId);
    const members = await this.members.list(viewer);
    const owner = members.find((member) => member.id === plan.owner.memberId);
    return { plan, members, owner };
  }

  private allowed(viewer: CurrentMember, plan: PlanRecord, owner: MemberView | undefined): boolean {
    return this.roles.mayReassign({
      viewer,
      ownerId: plan.owner.memberId,
      ownerTeamIds: (owner?.teams ?? []).map((team) => team.id),
    });
  }

  // The plan's open work, the old owner's: read in the transaction open in the call. The sessions on
  // its resolvers' tickets are those of the tickets that move: one merged stays its owner's, with a
  // review queued on it.
  private async openWork(plan: PlanRecord): Promise<PlanOpenWork> {
    const ticketKeys = this.work.keysOf(plan);
    const deliveryTickets = await this.tickets.openOfKeys(plan.owner, ticketKeys);
    return {
      plan,
      builderTickets: await this.builder.openOfPlan(plan.owner, plan.id),
      deliveryTickets,
      humanActions: await this.humanActions.openOfKeys(plan.owner, ticketKeys),
      runs: await this.runs.activeOfPlanWork(plan.owner, {
        planId: plan.id,
        ticketKeys: this.work.movingKeysOf(deliveryTickets),
      }),
    };
  }
}
