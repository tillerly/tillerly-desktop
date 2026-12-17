import { Injectable, OnModuleInit } from '@nestjs/common';
import type { ActorType } from '../actors/actors.types';
import { DomainEventsService } from '../domain-events/domain-events.service';
import { RunEventsService } from '../runs/dispatch/run-events.service';
import type { RunFinishedEvent, RunStartedEvent } from '../runs/runs.interface';
import type { PlanConversationTurn } from '../runs/planning/planning.interface';
import { RunQueueService } from '../runs/queue/run-queue.service';
import { RunsService } from '../runs/views/runs.service';
import { PlanPublishingService } from './publishing/plan-publishing.service';
import { PlanConversationRepository } from './plan-conversation.repository';
import { LOST_SESSION } from './plans.constants';
import { PUBLISH_OUTCOME } from './publishing/publishing.constants';
import { PlansService } from './plans.service';
import type { RunEndFacts } from './plans.types';
import type { TenantRef } from '../tenancy/tenancy.interface';

// Turns the end of a planner session into the planner's answer in the conversation, and the end of
// a publisher session into the new status of the plan; records what a planner turn that starts its
// plan's conversation runs, its owner's Custom prompt or the Default prompt.
@Injectable()
export class PlanRunListener implements OnModuleInit {
  // What the end of a planner's session means for its plan, told by the dispatch once it wrote it:
  // the planner's answer and its harness session are not in the outbox.
  private readonly handlers: Record<
    ActorType,
    (event: RunFinishedEvent, planId: string) => Promise<void>
  > = {
    planner: (event, planId) => this.plannerFinished(event, planId),
    publisher: () => Promise.resolve(),
    triage: () => Promise.resolve(),
    resolver: () => Promise.resolve(),
  };

  // What the end of a publisher's session means for its plan, from the outbox: it arrives however the
  // session ended — the dispatch, a cancel while it waited, a restart that interrupted it — and again
  // until it is handled, so a plan is never left publishing.
  private readonly ended: Record<
    ActorType,
    (tenant: TenantRef, ended: RunEndFacts) => Promise<void>
  > = {
    publisher: (tenant, ended) => this.publisherFinished(tenant, ended),
    planner: () => Promise.resolve(),
    triage: () => Promise.resolve(),
    resolver: () => Promise.resolve(),
  };

  constructor(
    private readonly events: RunEventsService,
    private readonly domainEvents: DomainEventsService,
    private readonly runs: RunsService,
    private readonly plans: PlansService,
    private readonly conversation: PlanConversationRepository,
    private readonly publishing: PlanPublishingService,
    private readonly queue: RunQueueService,
  ) {}

  onModuleInit(): void {
    this.events.onStarted((event) => this.started(event));
    this.events.onFinished((event) => this.handle(event));
    this.domainEvents.on('RunFinished', ({ tenantId, event }) =>
      this.ended[event.payload.actorType]({ tenantId }, event.payload),
    );
  }

  // A turn that starts the conversation records its prompt — the version and the revisions it runs:
  // the turns that resume it send only the new messages, so they run the prompt it started with. A
  // turn that resumes it records nothing.
  private async started(event: RunStartedEvent): Promise<void> {
    await Promise.all(
      [event.planConversation]
        .filter((turn): turn is PlanConversationTurn => turn?.starts === true)
        .map((turn) => this.conversation.recordPrompt(turn.planId, event.prompt)),
    );
  }

  private async handle(event: RunFinishedEvent): Promise<void> {
    if (event.planId) {
      await this.handlers[event.actorType](event, event.planId);
    }
  }

  // A plan no longer publishing — this end delivered again, or the plan deleted — gets no message.
  private async publisherFinished(
    tenant: TenantRef,
    { runId, planId }: RunEndFacts,
  ): Promise<void> {
    const status = planId === null ? null : await this.publishing.finish(tenant, planId);
    if (planId === null || status === null) {
      return;
    }
    const { summary } = await this.runs.get(tenant, runId);
    const outcome = status === 'published' ? PUBLISH_OUTCOME.published : PUBLISH_OUTCOME.incomplete;
    await this.conversation.addMessage({
      planId,
      role: 'system',
      content: summary ? `${outcome}\n\n${summary}` : outcome,
      runId,
    });
  }

  // The planner's answer joins the conversation. A turn that did not answer — it failed, or it ended
  // well and said nothing — gives its messages back to the next one, which the human asks for; a
  // conversation the harness lost starts again with the transcript.
  private async plannerFinished(event: RunFinishedEvent, planId: string): Promise<void> {
    const answered = event.status === 'succeeded' && event.summary;
    if (answered) {
      await this.conversation.addMessage({
        planId,
        role: 'agent',
        content: event.summary ?? '',
        runId: event.runId,
      });
    } else {
      await this.conversation.unbindRunMessages(planId, event.runId);
      await this.conversation.addMessage({
        planId,
        role: 'system',
        content: `The planner did not answer (${event.status}${event.error ? `: ${event.error}` : ''}). Send a message to try again.`,
        runId: event.runId,
      });
    }
    const lost = event.status !== 'succeeded' && LOST_SESSION.test(event.error ?? '');
    const sessionId = lost ? null : (event.sessionId ?? undefined);
    if (sessionId !== undefined) {
      await this.conversation.setHarnessSession(event.owner, planId, sessionId);
    }
    // The human wrote while the planner was answering: answer that too. Never after a turn that did
    // not answer: the messages it gave back are unanswered, and would queue a turn after the other.
    if (answered && (await this.conversation.countUnanswered(planId)) > 0) {
      await this.queue.enqueuePlanTurn(
        planId,
        (await this.plans.getOrThrow(event.owner, planId)).owner,
      );
    }
  }
}
