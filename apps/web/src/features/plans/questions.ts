import type { QuestionAnswer, PlanQuestionView } from '@tillerly/contracts/plans/plans.types';
import type { PlansKey } from './labels';
import type { PlanActiveRun } from '@tillerly/contracts/runs/runs.types';

// The planner's open questions (CONTEXT.md, Question) and the answers the member picks for them.
// The answers are sent together, with what was written in the composer, as one message.
//
// A question's choices, as values of its radio group: the recommended answer, one of the other
// answers the planner offered, or the member's own.
export const RECOMMENDED = 'recommended';
export const OWN = 'own';
const OPTION_PREFIX = 'option:';

// A question as it is answered: the planner's or a stopped session's (CONTEXT.md, Question, D159).
export type AskedQuestion = Pick<
  PlanQuestionView,
  'id' | 'question' | 'recommendation' | 'why' | 'options'
>;

export interface QuestionPick {
  choice: string;
  // What the member wrote as their own answer; kept when another choice is picked meanwhile.
  own: string;
}

// The picks of the open questions, by question id. A pick of a question no longer open is ignored.
export type QuestionPicks = Readonly<Record<string, QuestionPick>>;

export const NO_PICKS: QuestionPicks = {};

export interface OptionChoice {
  value: string;
  text: string;
}

// Whether the open questions can be answered, and if not, why: while a planner turn runs they can
// be read, not answered — the turn may ask again, which withdraws them; on a colleague's plan they
// are read only, as its owner alone answers them, which the plan's notice already says.
export type QuestionsLock = 'open' | 'answering' | 'colleague';

export const QUESTIONS_LOCK: Record<QuestionsLock, { locked: boolean; hint: PlansKey | null }> = {
  open: { locked: false, hint: null },
  answering: { locked: true, hint: 'questions.locked' },
  colleague: { locked: true, hint: null },
};

// The lock of the owner's open questions: answered unless a planner turn runs.
export const questionsLockOf = (answering: PlanActiveRun | null): QuestionsLock =>
  answering === null ? 'open' : 'answering';

export const openQuestionsOf = (questions: PlanQuestionView[]): PlanQuestionView[] =>
  questions.filter((question) => question.status === 'open');

// The other answers a question offers, each with its value in the radio group.
export const optionChoicesOf = ({ options }: Pick<PlanQuestionView, 'options'>): OptionChoice[] =>
  options.map((text, index) => ({ value: `${OPTION_PREFIX}${index}`, text }));

// A colleague's plan shows no pick: its owner alone answers.
export const UNPICKED: QuestionPick = { choice: '', own: '' };

// Each open question starts on its recommendation (D146): accepting the planner's advice is one
// click.
const PRESELECTED: QuestionPick = { choice: RECOMMENDED, own: '' };

export const pickOf = (picks: QuestionPicks, id: string): QuestionPick => picks[id] ?? PRESELECTED;

// The picks with one question's replaced, the others as they were.
const withPick = (picks: QuestionPicks, id: string, pick: QuestionPick): QuestionPicks =>
  Object.fromEntries(Object.entries(picks).concat([[id, pick]]));

export const withChoice = (picks: QuestionPicks, id: string, choice: string): QuestionPicks =>
  withPick(picks, id, { choice, own: pickOf(picks, id).own });

export const withOwn = (picks: QuestionPicks, id: string, own: string): QuestionPicks =>
  withPick(picks, id, { choice: pickOf(picks, id).choice, own });

export const isOwnPicked = (pick: QuestionPick): boolean => pick.choice === OWN;

// The text a pick answers with: the recommendation, the option, or the member's own words; none
// while their own answer is blank.
const answerTextOf = (question: AskedQuestion, { choice, own }: QuestionPick): string => {
  const fixed: Record<string, string> = {
    [RECOMMENDED]: question.recommendation,
    [OWN]: own.trim(),
  };
  const option = optionChoicesOf(question).find((candidate) => candidate.value === choice);
  return fixed[choice] ?? option?.text ?? '';
};

// The answers the next message carries: one per open question that has one, in the order asked.
export const answersOf = (open: AskedQuestion[], picks: QuestionPicks): QuestionAnswer[] =>
  open.flatMap((question) => {
    const answer = answerTextOf(question, pickOf(picks, question.id));
    return answer === '' ? [] : [{ questionId: question.id, answer }];
  });

// A question's number in the reading column, as the design writes it: 01, 02, 03.
export const questionNumberOf = (index: number): string => String(index + 1).padStart(2, '0');

// Where the member is among the open questions, shown one at a time: the one shown — the
// index kept within the questions open now —, and whether there is one before it and one after.
export interface QuestionStep {
  index: number;
  canPrevious: boolean;
  canNext: boolean;
}

export const questionStepOf = (index: number, count: number): QuestionStep => {
  const shown = Math.min(Math.max(index, 0), Math.max(count - 1, 0));
  return { index: shown, canPrevious: shown > 0, canNext: shown < count - 1 };
};

// The ids of the open questions, as one value a render can compare with the previous one.
export const openIdsOf = (open: PlanQuestionView[]): string =>
  open.map((question) => question.id).join(' ');

// How many questions the planner asked since the open ones were last seen: the count announced,
// or 0 when none is new (answered, withdrawn or unchanged).
export const newlyAskedOf = ({
  seenIds,
  open,
}: {
  seenIds: string;
  open: PlanQuestionView[];
}): number => {
  const seen = new Set(seenIds.split(' '));
  return open.filter((question) => !seen.has(question.id)).length;
};
