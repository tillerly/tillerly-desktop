import { Injectable } from '@nestjs/common';
import { assertNoRefusal } from '../../common/assert';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PlanConversationRepository } from '../plan-conversation.repository';
import { PlanMapper, planMessageSelect, planQuestionSelect } from '../plan.mapper';
import type { HumanMessage, NewPlanMessage, NewPlanQuestions } from '../plans.interface';
import { TURN_INPUT_ROLES } from '../plans.constants';
import type { PlanQuestionStatus, PlanMessageView, PlanQuestionView } from '../plans.types';
import { PlanQuestionsUtils } from '../utils/plan-questions.utils';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { RunPrompt } from '../../runs/runs.interface';
import { heldPlanWhere } from './prisma-plan.queries';
import { HeldPlanUtils } from './utils/held-plan.utils';

// The Prisma PlanConversationRepository: a plan's messages and the planner's questions, the
// conversation id, the prompt the conversation started with and the messages no turn read yet.
//
// `addHumanMessage` is held by the plan's update first in its transaction, its answers conditional
// on the questions still open; `askQuestions` withdraws the open ones in the same transaction;
// `recordPrompt` writes `plan_conversation_prompts` (its data by
// `PlanMapper.toConversationPromptData`); `unbindRunMessages` gives back the messages of a failed
// turn, and `countUnanswered` counts those of `TURN_INPUT_ROLES` no turn read.
@Injectable()
export class PrismaPlanConversationRepository extends PlanConversationRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: PlanMapper,
    private readonly questionRules: PlanQuestionsUtils,
    private readonly holds: HeldPlanUtils,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  async addMessage(message: NewPlanMessage): Promise<void> {
    await this.prisma.planMessage.create({ data: message });
  }

  async messages(planId: string): Promise<PlanMessageView[]> {
    const rows = await this.prisma.planMessage.findMany({
      where: { planId },
      select: planMessageSelect,
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => this.mapper.toMessage(row));
  }

  async addHumanMessage(
    owner: OwnerRef,
    { planId, content, answers, at }: HumanMessage,
  ): Promise<number> {
    const write = this.transactions.run(async () => {
      const tx = this.transactions.client();
      await this.holds.hold(tx, owner, planId);
      const message = await tx.planMessage.create({
        data: { planId, role: 'user', content, runId: null },
        select: { id: true },
      });
      const written = await Promise.all(
        answers.map(({ questionId, answer }) =>
          tx.planQuestion.updateMany({
            where: { id: questionId, planId, status: 'open' },
            data: { status: 'answered', answer, answeredAt: at, answerMessageId: message.id },
          }),
        ),
      );
      // Thrown inside the transaction, so that the message is not written either.
      assertNoRefusal(
        this.questionRules.refusalOf(
          answers.filter((_, index) => written[index].count === 0).map((a) => a.questionId),
        ),
      );
    });
    return this.holds.held(write);
  }

  async askQuestions(input: NewPlanQuestions, at: Date): Promise<string[]> {
    const asked = await this.transactions.run(async () => {
      const tx = this.transactions.client();
      await tx.planQuestion.updateMany({
        where: { planId: input.planId, status: 'open' },
        data: { status: 'withdrawn' },
      });
      // One after the other, each with its options: the ids in the order they were asked.
      const ids: string[] = [];
      for (const data of this.mapper.toQuestionRows(input, at)) {
        ids.push((await tx.planQuestion.create({ data, select: { id: true } })).id);
      }
      return ids;
    });
    return asked;
  }

  async questions(planId: string): Promise<PlanQuestionView[]> {
    return this.questionsIn(planId, ['open', 'answered']);
  }

  async openQuestions(planId: string): Promise<PlanQuestionView[]> {
    return this.questionsIn(planId, ['open']);
  }

  async openQuestionCounts(planIds: readonly string[]): Promise<number[]> {
    const rows = await this.prisma.planQuestion.groupBy({
      by: ['planId'],
      where: { planId: { in: Array.from(planIds) }, status: 'open' },
      _count: { _all: true },
    });
    return this.mapper.toOpenQuestionCounts(planIds, rows);
  }

  private async questionsIn(
    planId: string,
    statuses: PlanQuestionStatus[],
  ): Promise<PlanQuestionView[]> {
    const rows = await this.prisma.planQuestion.findMany({
      where: { planId, status: { in: statuses } },
      select: planQuestionSelect,
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => this.mapper.toQuestion(row));
  }

  async setHarnessSession(
    owner: OwnerRef,
    planId: string,
    sessionId: string | null,
  ): Promise<void> {
    await this.prisma.plan.updateMany({
      where: heldPlanWhere(owner, planId),
      data: { harnessSessionId: sessionId },
    });
  }

  // One statement, on the plan's id (plan_conversation_prompts_pkey).
  async recordPrompt(planId: string, prompt: RunPrompt): Promise<void> {
    await this.prisma.planConversationPrompt.upsert({
      where: { planId },
      create: this.mapper.toConversationPromptData(planId, prompt),
      update: this.mapper.toConversationPromptData(planId, prompt),
    });
  }

  async unbindRunMessages(planId: string, runId: string): Promise<void> {
    await this.prisma.planMessage.updateMany({
      where: { planId, runId, role: { in: [...TURN_INPUT_ROLES] } },
      data: { runId: null },
    });
  }

  async countUnanswered(planId: string): Promise<number> {
    return this.prisma.planMessage.count({
      where: { planId, role: { in: [...TURN_INPUT_ROLES] }, runId: null },
    });
  }
}
