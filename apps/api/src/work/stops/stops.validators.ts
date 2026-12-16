import { z } from 'zod';
import { MAX_QUESTIONS_PER_TURN } from '../../plans/plans.constants';
import { questionAnswerSchema } from '../../plans/plans.validators';
import { runFailureKindSchema } from '@tillerly/runner/protocol/runs/runs.validators';

// Where the dashboard sends its member to fix what failed a session (D159): a page of Settings —
// its Connectors for MCP servers given that did not load (D182).
export const fixPageSchema = z.enum(['harness', 'runner', 'connectors']);

// The answers to a stopped session's questions (D159): one per question, an option's words or
// the member's own (Other), each question once — the planner's shape of an answer.
export const answerQuestionsBodySchema = z.object({
  answers: z
    .array(questionAnswerSchema)
    .min(1)
    .max(MAX_QUESTIONS_PER_TURN)
    .refine(
      (answers) => new Set(answers.map((answer) => answer.questionId)).size === answers.length,
      'answer each question once',
    ),
});

// A question of a session that stopped (D159), as the dashboard shows it: the planner's shape,
// with its answer once given.
export const stopQuestionViewSchema = z.object({
  id: z.string(),
  question: z.string(),
  recommendation: z.string(),
  why: z.string(),
  options: z.array(z.string()),
  answer: z.string().nullable(),
  answeredAt: z.string().nullable(),
});

// Why a resolver's session stopped (D159): what it tried and its questions — or why it failed,
// its kind and the page of Settings that fixes it (null when none does: Resume, or the session).
export const sessionStopViewSchema = z.object({
  // The human action it left, which Work shows and answers.
  humanActionId: z.string(),
  // Whether that item still waits for its member: false once it is done, its ticket resumed since or not.
  open: z.boolean(),
  tried: z.string().nullable(),
  questions: z.array(stopQuestionViewSchema),
  failureKind: runFailureKindSchema.nullable(),
  fixPage: fixPageSchema.nullable(),
  // The tracked ticket Resume starts again; null when the session held none.
  ticketId: z.string().nullable(),
});
