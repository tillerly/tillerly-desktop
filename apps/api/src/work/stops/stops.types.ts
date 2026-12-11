import type { z } from 'zod';
import type {
  answerQuestionsBodySchema,
  fixPageSchema,
  sessionStopViewSchema,
  stopQuestionViewSchema,
} from './stops.validators';

export type FixPage = z.infer<typeof fixPageSchema>;

export type AnswerQuestionsBody = z.infer<typeof answerQuestionsBodySchema>;

export type SessionStopView = z.infer<typeof sessionStopViewSchema>;

export type StopQuestionView = z.infer<typeof stopQuestionViewSchema>;
