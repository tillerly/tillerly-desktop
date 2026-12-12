import type { MessageBody, QuestionAnswer } from '@tillerly/contracts/plans/plans.types';
import { messageBodySchema } from '@tillerly/contracts/plans/plans.validators';
import { lengthOf } from '@tillerly/ui/lib/form/bounds';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssues } from '@tillerly/ui/lib/form/field-issues';

// A message to the planner (POST /plans/:id/messages).
//
// What the composer sends: what the member wrote, and their answers to the open questions.
export interface MessageValues {
  draft: string;
  answers: QuestionAnswer[];
}

// A message with no text and no answer is not sent: Send is disabled, the shortcut does nothing.
export const isEmptyMessage = ({ draft, answers }: MessageValues): boolean =>
  draft.trim() === '' && answers.length === 0;

export const parseMessage = (values: MessageValues): FormResult<MessageBody> | null => {
  return isEmptyMessage(values)
    ? null
    : parseWith(messageBodySchema, {
        // No text is no content: a message of answers only.
        content: values.draft.trim() || undefined,
        answers: values.answers,
      });
};

export const MESSAGE_ISSUES = {
  content: {
    key: 'plans:invalid.content',
    values: lengthOf(messageBodySchema.shape.content.unwrap()),
  },
} satisfies FieldIssues;
