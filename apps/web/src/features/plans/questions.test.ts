import { describe, expect, test } from 'vitest';
import { planQuestion } from '@/mocks/fixtures/plans';
import {
  answersOf,
  questionsLockOf,
  NO_PICKS,
  newlyAskedOf,
  openIdsOf,
  openQuestionsOf,
  optionChoicesOf,
  OWN,
  pickOf,
  questionNumberOf,
  questionStepOf,
  RECOMMENDED,
  UNPICKED,
  withChoice,
  withOwn,
} from './questions';

// The planner's open questions without a DOM: only the open ones, locked while a turn runs, each
// choice's value; the answers picked — the recommendation preselected (D146), none on a colleague's
// plan, an option or an own answer trimmed in the order asked, a blank own answer or a pick of a
// question no longer open ignored, an own answer kept across choices; one question at a time; and
// the questions a turn announces.

const badge = planQuestion();
const copy = planQuestion({
  id: 'question-copy',
  question: 'Does the badge say "declined" or "refused"?',
  recommendation: 'Declined',
  options: [],
});

describe('the open questions', () => {
  test('Given questions open and answered, when the open ones are read, then only those still open are', () => {
    const answered = planQuestion({ id: 'question-old', status: 'answered', answer: 'Yes' });

    expect(openQuestionsOf([answered, badge])).toEqual([badge]);
  });

  test('Given a planner turn running, when the questions are shown, then they are locked; otherwise not', () => {
    const turn = {
      id: 'run-turn-2',
      actorType: 'planner' as const,
      status: 'running' as const,
      blockedReason: null,
      startedAt: null,
    };

    expect(questionsLockOf(turn)).toBe('answering');
    expect(questionsLockOf(null)).toBe('open');
  });

  test('Given a question with one other answer, when its choices are listed, then each has its own value', () => {
    expect(optionChoicesOf(badge)).toEqual([{ value: 'option:0', text: 'Red, as an error' }]);
  });
});

describe('the answers picked', () => {
  test('Given two open questions and nothing picked, when the answers are read, then each answers with its recommendation, preselected (D146)', () => {
    expect(answersOf([badge, copy], NO_PICKS)).toEqual([
      { questionId: badge.id, answer: badge.recommendation },
      { questionId: copy.id, answer: copy.recommendation },
    ]);
  });

  test('Given a colleague’s plan, when its picks are shown, then none is picked', () => {
    expect(UNPICKED.choice).toBe('');
    expect(pickOf(NO_PICKS, badge.id).choice).toBe(RECOMMENDED);
  });

  test('Given an option of one and an own answer of the other, when the answers are read, then each answers with its text, trimmed, in the order asked', () => {
    const picks = withOwn(
      withChoice(withChoice(NO_PICKS, copy.id, OWN), badge.id, 'option:0'),
      copy.id,
      '  Refused  ',
    );

    expect(answersOf([badge, copy], picks)).toEqual([
      { questionId: badge.id, answer: 'Red, as an error' },
      { questionId: copy.id, answer: 'Refused' },
    ]);
  });

  test('Given Another answer picked with nothing written, when the answers are read, then it does not answer', () => {
    const picks = withOwn(withChoice(NO_PICKS, copy.id, OWN), copy.id, '  ');

    expect(answersOf([copy], picks)).toEqual([]);
  });

  test('Given three open questions, when they are numbered, then 01, 02, 03', () => {
    expect([0, 1, 2].map(questionNumberOf)).toEqual(['01', '02', '03']);
  });

  test('Given a pick of a question no longer open, when the answers are read, then it is ignored', () => {
    const picks = withChoice(NO_PICKS, 'question-withdrawn', OWN);

    expect(answersOf([badge], picks)).toEqual([
      { questionId: badge.id, answer: badge.recommendation },
    ]);
  });

  test('Given an own answer written, when another choice is picked and Another answer again, then what was written is kept', () => {
    const written = withOwn(withChoice(NO_PICKS, copy.id, OWN), copy.id, 'Refused');
    const back = withChoice(withChoice(written, copy.id, RECOMMENDED), copy.id, OWN);

    expect(answersOf([copy], back)).toEqual([{ questionId: copy.id, answer: 'Refused' }]);
  });
});

describe('one question at a time', () => {
  test('Given three open questions, when the member is on the first, the second and the last, then the way back and forward follow', () => {
    expect([questionStepOf(0, 3), questionStepOf(1, 3), questionStepOf(2, 3)]).toEqual([
      { index: 0, canPrevious: false, canNext: true },
      { index: 1, canPrevious: true, canNext: true },
      { index: 2, canPrevious: true, canNext: false },
    ]);
  });

  test('Given the member on the third question, when only two stay open, then the last open is shown; with one, neither way', () => {
    expect(questionStepOf(2, 2)).toEqual({ index: 1, canPrevious: true, canNext: false });
    expect(questionStepOf(0, 1)).toEqual({ index: 0, canPrevious: false, canNext: false });
  });
});

describe('the questions announced', () => {
  test('Given no question seen, when a turn asks two, then two are announced', () => {
    expect(newlyAskedOf({ seenIds: '', open: [badge, copy] })).toBe(2);
  });

  test('Given two questions seen, when one is answered or both stay, then none is announced', () => {
    const seenIds = openIdsOf([badge, copy]);

    expect(newlyAskedOf({ seenIds, open: [copy] })).toBe(0);
    expect(newlyAskedOf({ seenIds, open: [badge, copy] })).toBe(0);
  });

  test('Given one question seen, when the planner asks again with a new one, then one is announced', () => {
    expect(newlyAskedOf({ seenIds: openIdsOf([badge]), open: [copy] })).toBe(1);
  });
});
