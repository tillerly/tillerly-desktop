import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { BUILDER_STEP_OF } from '../../actors/actor-definitions.constants';
import type { ActorBuilderStep } from '../../actors/actors.types';
import type { TicketRecord } from '../../work/work.interface';
import type { TicketStatus } from '../../work/work.types';
import type { FoldedBuildState } from '../../work/builds/builds.types';
import { BUILDER_FLOW, NO_REACTION, OPEN_STEP_STATES, PASSED_STATES } from '../builder.constants';
import type {
  BuilderReaction,
  BuilderStepRecord,
  BuilderTicketRecord,
  HeadCommitFacts,
  RevisionFacts,
  StepChange,
  StepMove,
} from '../builder.interface';
import type { BuilderStep, BuilderStepState, RunFinishedPayload } from '../builder.types';

// What the flow does with the facts of the other contexts and with the member's actions. Each
// method takes the ticket as it is and the fact, and returns the Steps it moves: a fact that does
// not apply, or arrives a second time, moves nothing.
@Injectable()
export class BuilderFlowUtils {
  // The sessions of an actor, by the Step its definition says they move (BUILDER_STEP_OF): the
  // planner's and the publisher's work on the plan; a resolver's start is its own fact; the triage's
  // move none.
  private readonly queuedByStep: Record<
    ActorBuilderStep,
    (ticket: BuilderTicketRecord) => StepChange[]
  > = {
    plan: (ticket) => this.move(ticket, 'plan', 'running', { from: OPEN_STEP_STATES }),
    publish: (ticket) => this.move(ticket, 'publish', 'running', { from: OPEN_STEP_STATES }),
    resolve: () => [],
    none: () => [],
  };

  private readonly startedByStep: Record<
    ActorBuilderStep,
    (ticket: BuilderTicketRecord, run: RunFinishedPayload) => StepChange[]
  > = {
    plan: (ticket) => this.queuedByStep.plan(ticket),
    publish: (ticket) => this.queuedByStep.publish(ticket),
    // A session the resolve Step has not seen yet is a new attempt: the first one, a review, an
    // answer or a fix of the build.
    resolve: (ticket, run) =>
      this.stepOf(ticket, 'resolve').detail.runId === run.runId
        ? []
        : this.move(ticket, 'resolve', 'running', {
            from: [...OPEN_STEP_STATES, 'done'],
            detail: { runId: run.runId, error: undefined },
            newAttempt: true,
          }),
    none: () => [],
  };

  private readonly finishedByStep: Record<
    ActorBuilderStep,
    (ticket: BuilderTicketRecord, run: RunFinishedPayload) => StepChange[]
  > = {
    plan: (ticket, run) =>
      run.status === 'failed'
        ? this.move(ticket, 'plan', 'failed', {
            from: ['running', 'needs_you'],
            detail: { runId: run.runId, error: run.error ?? undefined },
          })
        : this.move(ticket, 'plan', 'needs_you', {
            from: ['running'],
            detail: { runId: run.runId },
          }),
    // The end of publishing is the plan's own fact: PlanPublished or PlanPublishFailed.
    publish: () => [],
    resolve: (ticket, run) =>
      this.stepOf(ticket, 'resolve').detail.runId === run.runId
        ? this.resolverEnded(ticket, run)
        : [],
    none: () => [],
  };

  // A Delivery ticket's status, as the Steps it moves. A question before the pull request waits on
  // the resolve Step; after it, on the pull request.
  private readonly byTicketStatus: Record<
    TicketStatus,
    (ticket: BuilderTicketRecord) => BuilderReaction
  > = {
    in_progress: (ticket) => ({
      changes: this.move(ticket, 'resolve', 'running', {
        from: ['pending', 'failed', 'needs_you'],
      }),
    }),
    pushed: (ticket) => ({
      changes: [
        ...this.move(ticket, 'resolve', 'done', { from: OPEN_STEP_STATES }),
        ...this.move(ticket, 'pull_request', 'needs_you', { from: ['pending'] }),
      ],
    }),
    pr_open: (ticket) => ({
      changes: [
        ...this.move(ticket, 'resolve', 'done', { from: OPEN_STEP_STATES }),
        ...this.move(ticket, 'pull_request', 'waiting', {
          from: ['pending', 'running', 'needs_you'],
        }),
      ],
    }),
    needs_human: (ticket) => ({
      changes: [
        ...this.move(ticket, 'resolve', 'needs_you', { from: ['pending', 'running'] }),
        ...this.move(ticket, 'pull_request', 'needs_you', { from: ['waiting', 'running'] }),
      ],
    }),
    merged: (ticket) => ({
      changes: [
        ...this.move(ticket, 'pull_request', 'done'),
        ...this.move(ticket, 'merge', 'done'),
      ],
      status: 'done',
    }),
    declined: (ticket) => ({
      changes: [
        ...this.move(ticket, 'pull_request', 'closed'),
        ...this.move(ticket, 'merge', 'closed'),
      ],
      status: 'declined',
    }),
    // Cancelled only by the Builder, which removes its ticket first: no Builder ticket is left to move.
    cancelled: () => ({ changes: [] }),
  };

  // The builds of the head commit, folded. A green build opens QA, or keeps it done when QA was done
  // on this very commit.
  private readonly byBuildState: Record<
    FoldedBuildState,
    (ticket: BuilderTicketRecord, commit: string) => StepChange[]
  > = {
    waiting: (ticket) => this.move(ticket, 'ci', 'waiting'),
    running: (ticket) => this.move(ticket, 'ci', 'running'),
    passed: (ticket, commit) => [
      ...this.move(ticket, 'ci', 'done'),
      ...this.move(ticket, 'qa', ticket.qaDoneCommit === commit ? 'done' : 'needs_you'),
    ],
    failed: (ticket) => this.move(ticket, 'ci', 'failed'),
  };

  constructor(private readonly optional: OptionalUtils) {}

  // The first Step neither done nor skipped, while the ticket is active.
  currentStep(ticket: BuilderTicketRecord): BuilderStep | null {
    return ticket.status === 'active'
      ? (BUILDER_FLOW.find((step) => !PASSED_STATES.has(this.stepOf(ticket, step).state)) ?? null)
      : null;
  }

  onRunQueued(ticket: BuilderTicketRecord, run: RunFinishedPayload): BuilderReaction {
    return { changes: this.queuedByStep[BUILDER_STEP_OF[run.actorType]](ticket) };
  }

  onRunStarted(ticket: BuilderTicketRecord, run: RunFinishedPayload): BuilderReaction {
    return { changes: this.startedByStep[BUILDER_STEP_OF[run.actorType]](ticket, run) };
  }

  onRunFinished(ticket: BuilderTicketRecord, run: RunFinishedPayload): BuilderReaction {
    return { changes: this.finishedByStep[BUILDER_STEP_OF[run.actorType]](ticket, run) };
  }

  // The member ended the revision with Implement: T1 needs no publishing unless it changed.
  onImplementationRequested(ticket: BuilderTicketRecord, facts: RevisionFacts): BuilderReaction {
    return {
      changes: [
        ...this.move(ticket, 'plan', 'done', { from: OPEN_STEP_STATES }),
        ...this.optional.itemsWhen(
          !facts.ticketChanged,
          this.move(ticket, 'publish', 'skipped', { from: ['pending'] }),
        ),
      ],
    };
  }

  // Started without a plan: there is no revision, so plan and publish are skipped, and the resolver
  // is the current Step. Nothing moves them afterwards: no reaction moves a Step from skipped.
  onStartedWithoutPlan(ticket: BuilderTicketRecord): BuilderReaction {
    return {
      changes: [
        ...this.move(ticket, 'plan', 'skipped', { from: ['pending', 'running'] }),
        ...this.move(ticket, 'publish', 'skipped', { from: ['pending'] }),
      ],
    };
  }

  // T1 is on Jira as the revision left it: the revision is over, and implementation starts, unless
  // it was requested already (plan done) or there was no revision (plan skipped).
  onPlanPublished(ticket: BuilderTicketRecord): BuilderReaction {
    return {
      changes: this.move(ticket, 'publish', 'done', { from: OPEN_STEP_STATES }),
      requestImplementation: !PASSED_STATES.has(this.stepOf(ticket, 'plan').state),
    };
  }

  onPlanPublishFailed(ticket: BuilderTicketRecord): BuilderReaction {
    return { changes: this.move(ticket, 'publish', 'failed', { from: ['pending', 'running'] }) };
  }

  // A planned ticket entered the Builder (D80): its Steps catch up with its resolvers' ticket, if a
  // resolver claimed it already.
  onEntered(ticket: BuilderTicketRecord, status: TicketStatus | null): BuilderReaction {
    return status === null ? NO_REACTION : this.byTicketStatus[status](ticket);
  }

  onTicketStatusChanged(ticket: BuilderTicketRecord, status: TicketStatus): BuilderReaction {
    return this.byTicketStatus[status](ticket);
  }

  // A new head commit: its builds are awaited, and QA is to do again. One the ticket has left since is
  // a fact delivered late — an outbox does not hold back the facts behind one that failed — and moves
  // nothing: the CI Step would follow a commit no build comes for.
  onHeadCommitChanged(
    ticket: BuilderTicketRecord,
    { commit, headCommit }: HeadCommitFacts,
  ): BuilderReaction {
    return commit !== headCommit || this.stepOf(ticket, 'ci').detail.commit === commit
      ? NO_REACTION
      : {
          changes: [
            ...this.move(ticket, 'ci', 'waiting', { detail: { commit }, newAttempt: true }),
            ...this.move(ticket, 'qa', 'pending'),
          ],
        };
  }

  // A build of an older commit than the one the CI Step is about changes nothing.
  onBuildChanged(
    ticket: BuilderTicketRecord,
    commit: string,
    state: FoldedBuildState,
  ): BuilderReaction {
    return this.stepOf(ticket, 'ci').detail.commit === commit
      ? { changes: this.byBuildState[state](ticket, commit) }
      : NO_REACTION;
  }

  // QA Done holds for the commit the green build was on.
  onQaDone(ticket: BuilderTicketRecord): BuilderReaction {
    return {
      changes: this.move(ticket, 'qa', 'done'),
      qaDoneCommit: this.stepOf(ticket, 'ci').detail.commit,
    };
  }

  // Whether the ticket's own work was merged: its Delivery ticket merged by a write since the
  // Builder ticket was created. A key merged before, outside the Builder, keeps a merged Delivery
  // ticket that nothing writes until a resolver claims it again: that merge is not this ticket's.
  mergedSinceStart(ticket: BuilderTicketRecord, delivered: TicketRecord | null): boolean {
    return (
      delivered?.status === 'merged' && delivered.updatedAt.getTime() >= ticket.createdAt.getTime()
    );
  }

  // Whether QA can be done: the build of the head commit is green, and QA is not done yet.
  qaReady(ticket: BuilderTicketRecord): boolean {
    return (
      this.stepOf(ticket, 'ci').state === 'done' && this.stepOf(ticket, 'qa').state === 'needs_you'
    );
  }

  stepOf(ticket: BuilderTicketRecord, step: BuilderStep): BuilderStepRecord {
    return (
      ticket.steps.find((candidate) => candidate.step === step) ?? {
        step,
        state: 'pending',
        attempt: 0,
        detail: {},
        startedAt: null,
        finishedAt: null,
      }
    );
  }

  // A resolver session of the resolve Step ended. A review or a resumption is done when it ends
  // well; a first session that ended well without pushing left the ticket for Resume.
  private resolverEnded(ticket: BuilderTicketRecord, run: RunFinishedPayload): StepChange[] {
    const outcome: Readonly<Record<'failed' | 'ended' | 'followedUp', StepChange[]>> = {
      failed: this.move(ticket, 'resolve', 'failed', {
        from: ['running'],
        detail: { error: run.error ?? 'The session did not finish' },
      }),
      ended: this.move(ticket, 'resolve', 'failed', {
        from: ['running'],
        detail: { error: 'The session ended before the ticket was pushed: resume it' },
      }),
      followedUp: this.move(ticket, 'resolve', 'done', { from: ['running'] }),
    };
    return outcome[
      run.status !== 'succeeded' ? 'failed' : run.followUpTicketId ? 'followedUp' : 'ended'
    ];
  }

  private move(
    ticket: BuilderTicketRecord,
    step: BuilderStep,
    state: BuilderStepState,
    { from, detail, newAttempt }: StepMove = {},
  ): StepChange[] {
    const current = this.stepOf(ticket, step).state;
    return !from || from.includes(current) ? [{ step, state, detail, newAttempt }] : [];
  }
}
