import type { SessionStopView } from '@tillerly/contracts/work/stops/stops.types';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';

// A resolver's session that stopped, as Work shows it (D159): its questions to answer, the
// questions answered, or the failure to fix. Any other human action is asked as before.
export type StopKind = 'none' | 'asked' | 'answered' | 'failed';

// What the item is, from its stop: no stop, a failure (a kind), questions all answered, or open.
export const stopKindOf = ({ stop }: Pick<HumanActionView, 'stop'>): StopKind => {
  if (stop === null) {
    return 'none';
  }
  if (stop.failureKind !== null) {
    return 'failed';
  }
  return stop.questions.every((question) => question.answer !== null) ? 'answered' : 'asked';
};

// The heading of a stop's detail, by its kind: who stopped, and why in a word — a plural for its
// questions' count, which i18next picks.
export const STOP_HEADING = {
  asked: 'stop.asked',
  answered: 'stop.answered',
  failed: 'stop.failed',
} as const satisfies Record<Exclude<StopKind, 'none'>, string>;

// Whether its detail offers Mark as done: not while its questions wait for their answers, which
// close it.
export const MARKS_DONE: Record<StopKind, boolean> = {
  none: true,
  asked: false,
  answered: true,
  failed: true,
};

// The questions of a stop, never none: the stop of an item that has one.
export const questionsOf = (stop: SessionStopView | null) => stop?.questions ?? [];
