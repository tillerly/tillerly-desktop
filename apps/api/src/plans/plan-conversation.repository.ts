import type { HumanMessage, NewPlanMessage, NewPlanQuestions } from './plans.interface';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { RunPrompt } from '../runs/runs.interface';
import type { PlanMessageView, PlanQuestionView } from './plans.types';

// A plan's conversation with its planner: its messages, the questions the planner asks and their
// answers, and the harness session the turns resume. Reached by the plan's id once the plan was read
// in its organization (PlanRepository).
export abstract class PlanConversationRepository {
  abstract addMessage(message: NewPlanMessage): Promise<void>;

  abstract messages(planId: string): Promise<PlanMessageView[]>;

  // A message of the human and the answers it carries, in one transaction: each answered question
  // must still be open (a conditional write), or nothing is written and QuestionNotOpen is thrown;
  // held by the plan's owner: 0 when it is no longer theirs, and nothing is written.
  abstract addHumanMessage(owner: OwnerRef, message: HumanMessage): Promise<number>;

  // The questions a planner turn asks, in one transaction that withdraws every question still open.
  // Their ids, in the order asked.
  abstract askQuestions(input: NewPlanQuestions, at: Date): Promise<string[]>;

  // The questions open and answered, in the order asked.
  abstract questions(planId: string): Promise<PlanQuestionView[]>;

  abstract openQuestions(planId: string): Promise<PlanQuestionView[]>;

  // How many questions each plan has open, in the order of the ids: one statement for a page.
  abstract openQuestionCounts(planIds: readonly string[]): Promise<number[]>;

  // Held by the turn's owner: a turn that ended as a Reassign moved the plan leaves its session on the
  // old owner's machine, and the new owner's conversation starts again.
  abstract setHarnessSession(
    owner: OwnerRef,
    planId: string,
    sessionId: string | null,
  ): Promise<void>;

  // The prompt the planner's conversation of the plan started with — its version and revisions —,
  // written by the turn that starts it, in one statement: a conversation started again replaces it.
  abstract recordPrompt(planId: string, prompt: RunPrompt): Promise<void>;

  // The messages a failed planner turn read, the human's and the dashboard's notices, go back to the
  // next turn.
  abstract unbindRunMessages(planId: string, runId: string): Promise<void>;

  // The messages no turn has read yet: the human's and the dashboard's notices (TURN_INPUT_ROLES).
  abstract countUnanswered(planId: string): Promise<number>;
}
