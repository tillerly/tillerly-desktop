import { Injectable } from '@nestjs/common';
import { QuestionNotOpen } from '../plans.errors';
import type { AnswerFacts, HumanMessageFacts } from '../plans.interface';

// The planner's questions and the human's answers to them.
@Injectable()
export class PlanQuestionsUtils {
  // An answer to a question that is not open on the plan refuses the whole message.
  refusalOf(notOpen: readonly string[]): QuestionNotOpen | null {
    return notOpen.length > 0 ? new QuestionNotOpen() : null;
  }

  // The questions answered that are not among the open ones of the plan.
  notOpen({ open, answers }: AnswerFacts): string[] {
    return answers
      .map((answer) => answer.questionId)
      .filter((id) => !open.some((question) => question.id === id));
  }

  // What the planner reads: each answer under its question, in the order the questions were asked,
  // then what the human wrote.
  messageOf({ open, answers, content }: HumanMessageFacts): string {
    const answered = open.flatMap((question) =>
      answers
        .filter((answer) => answer.questionId === question.id)
        .map(
          (answer) => `**Your question:** ${question.question}\n**My answer:** ${answer.answer}`,
        ),
    );
    return [...answered, content ?? ''].filter(Boolean).join('\n\n');
  }
}
