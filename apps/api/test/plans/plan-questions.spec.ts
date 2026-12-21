import { PlanRulesUtils } from '../../src/plans/utils/plan-rules.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { describe, expect, test } from 'vitest';
import { PlanMapper } from '../../src/plans/plan.mapper';
import { QuestionNotOpen } from '../../src/plans/plans.errors';
import { messageBodySchema, planQuestionInputsSchema } from '../../src/plans/plans.validators';
import { DocumentationUtils } from '../../src/plans/publishing/utils/documentation.utils';
import { PlanQuestionsUtils } from '../../src/plans/utils/plan-questions.utils';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import type { PlanQuestionView } from '../../src/plans/plans.types';

// The planner's questions without a database: an answer to a question not open found and refused
// QuestionNotOpen; the message with each answer under its question in the order asked, then the
// text; `messageBodySchema` (answers without text pass, neither or one question answered twice is
// refused); `planQuestionInputsSchema` (1 to 3); `PlanMapper.toQuestion` (options in their order,
// ISO dates).

const questions = new PlanQuestionsUtils();

const openQuestion = (id: string, question: string): PlanQuestionView => ({
  id,
  runId: 'run-1',
  question,
  recommendation: 'The recommended answer',
  why: 'Because',
  options: [],
  status: 'open',
  answer: null,
  askedAt: '2026-10-06T10:00:00.000Z',
  answeredAt: null,
});

const open = [
  openQuestion('q1', 'Which Slack channel gets the alerts?'),
  openQuestion('q2', 'One alert per night or one per order?'),
];

describe('PlanQuestionsUtils', () => {
  test('Given answers to open questions only, when checked, then none is refused', () => {
    const notOpen = questions.notOpen({
      open,
      answers: [{ questionId: 'q2', answer: 'Per night' }],
    });

    expect(questions.refusalOf(notOpen)).toBeNull();
  });

  test('Given an answer to a question that is not open, when checked, then it is found and refused with QuestionNotOpen', () => {
    const notOpen = questions.notOpen({
      open,
      answers: [
        { questionId: 'q1', answer: 'T3' },
        { questionId: 'gone', answer: 'Late' },
      ],
    });

    expect(notOpen).toEqual(['gone']);
    expect(questions.refusalOf(notOpen)).toBeInstanceOf(QuestionNotOpen);
  });

  test('Given two answers sent in reverse order and a comment, when the message is composed, then each answer is under its question, in the order asked, and the comment last', () => {
    const message = questions.messageOf({
      open,
      answers: [
        { questionId: 'q2', answer: 'One per night' },
        { questionId: 'q1', answer: 'The T3 channel' },
      ],
      content: 'Also tag the team.',
    });

    expect(message).toBe(
      [
        '**Your question:** Which Slack channel gets the alerts?\n**My answer:** The T3 channel',
        '**Your question:** One alert per night or one per order?\n**My answer:** One per night',
        'Also tag the team.',
      ].join('\n\n'),
    );
  });

  test('Given no answer, when the message is composed, then it is what the human wrote', () => {
    expect(questions.messageOf({ open, answers: [], content: 'Go on' })).toBe('Go on');
  });
});

describe('messageBodySchema', () => {
  test('Given answers and no text, when parsed, then it passes', () => {
    expect(
      messageBodySchema.safeParse({ answers: [{ questionId: 'q1', answer: 'T3' }] }).success,
    ).toBe(true);
  });

  test('Given neither text nor answers, when parsed, then it is refused', () => {
    expect(messageBodySchema.safeParse({}).success).toBe(false);
  });

  test('Given one question answered twice, when parsed, then it is refused', () => {
    const answer = { questionId: 'q1', answer: 'T3' };

    expect(messageBodySchema.safeParse({ answers: [answer, answer] }).success).toBe(false);
  });
});

describe('planQuestionInputsSchema', () => {
  const question = { question: 'Which?', recommendation: 'This', why: 'Because' };

  test('Given 1 to 3 questions, when parsed, then they pass with no options by default', () => {
    expect(planQuestionInputsSchema.parse([question])[0].options).toEqual([]);
  });

  test('Given no question or four, when parsed, then they are refused', () => {
    expect(planQuestionInputsSchema.safeParse([]).success).toBe(false);
    expect(
      planQuestionInputsSchema.safeParse([question, question, question, question]).success,
    ).toBe(false);
  });
});

describe('PlanMapper.toQuestion', () => {
  const mapper = new PlanMapper(
    new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    new DocumentationUtils(),
    new OwnerUtils(),
    new OptionalUtils(),
    new PlanRulesUtils(),
  );
  const row = {
    id: 'q1',
    runId: null,
    question: 'Which?',
    recommendation: 'This',
    why: 'Because',
    options: [{ text: 'That' }, { text: 'Other' }],
    status: 'answered' as const,
    answer: 'This',
    createdAt: new Date('2026-10-06T10:00:00Z'),
    answeredAt: new Date('2026-10-06T10:05:00Z'),
  };

  test('Given an answered row, when mapped, then its options keep their order and its dates are ISO strings', () => {
    expect(mapper.toQuestion(row)).toEqual({
      id: 'q1',
      runId: null,
      question: 'Which?',
      recommendation: 'This',
      why: 'Because',
      options: ['That', 'Other'],
      status: 'answered',
      answer: 'This',
      askedAt: '2026-10-06T10:00:00.000Z',
      answeredAt: '2026-10-06T10:05:00.000Z',
    });
  });
});
