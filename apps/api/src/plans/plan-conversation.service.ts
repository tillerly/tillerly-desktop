import { Injectable } from '@nestjs/common';
import { assertAffectedOr, assertNoRefusal } from '../common/assert';
import type { CurrentMember } from '../members/members.interface';
import { RunQueueService } from '../runs/queue/run-queue.service';
import type { TenantRef } from '../tenancy/tenancy.interface';
import { PlanConversationRepository } from './plan-conversation.repository';
import type { NewPlanQuestions } from './plans.interface';
import { PlansService } from './plans.service';
import type { MessageBody, PlanDetailView } from './plans.types';
import { PlanQuestionsUtils } from './utils/plan-questions.utils';
import { PlanRulesUtils } from './utils/plan-rules.utils';

// The conversation of a plan with its planner: what the human writes and answers, and the questions a
// planner turn asks. Each message of the human queues the planner's next turn.
@Injectable()
export class PlanConversationService {
  constructor(
    private readonly plans: PlansService,
    private readonly conversation: PlanConversationRepository,
    private readonly queue: RunQueueService,
    private readonly questionRules: PlanQuestionsUtils,
    private readonly rules: PlanRulesUtils,
  ) {}

  // What the human writes and their answers to the planner's open questions, as one message the
  // planner reads under each question. A question answered meanwhile, or withdrawn because the
  // planner asked again, refuses the whole message: the repository's write holds it under a race.
  // By the plan's owner only: the turn runs as them. Never to the plan of a ticket started without a
  // plan, which has no planner (PlanRulesUtils.messageRefusal).
  async sendMessage(
    viewer: CurrentMember,
    id: string,
    { content, answers }: MessageBody,
  ): Promise<PlanDetailView> {
    const plan = await this.plans.getOwnedOrThrow(viewer, id);
    assertNoRefusal(this.rules.messageRefusal(plan));
    const facts = { open: await this.conversation.openQuestions(id), answers, content };
    assertNoRefusal(this.questionRules.refusalOf(this.questionRules.notOpen(facts)));
    const added = await this.conversation.addHumanMessage(viewer, {
      planId: id,
      content: this.questionRules.messageOf(facts),
      answers,
      at: new Date(),
    });
    await assertAffectedOr(added, () => this.plans.whyNotHeld(viewer, id));
    await this.queue.enqueuePlanTurn(id, plan.owner);
    return this.plans.get(viewer, id);
  }

  // The questions a planner turn asks the human (ask_questions): they replace every question still
  // open. Their ids, in the order asked.
  async askQuestions(tenant: TenantRef, input: NewPlanQuestions): Promise<string[]> {
    await this.plans.getOrThrow(tenant, input.planId);
    return this.conversation.askQuestions(input, new Date());
  }
}
