import type { MyRunnerView } from '@tillerly/contracts/runners/runners.types';
import type { SessionsChoice } from '@tillerly/contracts/runs/pause/pause.types';
import type { GroupKey } from '@/lib/i18n/keys';

const FIRST_CHOICE: Record<`${boolean}`, SessionsChoice> = { true: 'start', false: 'finish' };

// What the person may choose for their sessions now (D204), its words, and what is asked first: Resume
// while they are paused, else Pause; then Stop now, while one runs.
export const choicesOf = ({ runner, paused }: MyRunnerView): SessionsChoice[] => {
  // No machine, nothing to pause; paused before it went, the pause is still theirs to end.
  if (runner === null && !paused) {
    return [];
  }
  const running = runner !== null && runner.runningSessions > 0;
  return [FIRST_CHOICE[`${paused}`]].concat(running ? ['stop'] : []);
};

export const CHOICE_LABEL: Record<SessionsChoice, GroupKey<'pause', 'choices'>> = {
  start: 'choices.start',
  finish: 'choices.finish',
  stop: 'choices.stop',
};

// Whether a choice ends what runs: asked first.
export const ASKED_FIRST: Record<SessionsChoice, boolean> = {
  start: false,
  finish: false,
  stop: true,
};

// How the choices are offered on Settings › This machine: a menu when there are several, a plain button
// for one — Pause, or Resume —, never a menu of one item. Stop now is never the one: it comes second.
export type SessionsControl = 'menu' | 'button';

const CONTROL_OF: Record<`${boolean}`, SessionsControl> = { true: 'menu', false: 'button' };

export const sessionsControlOf = (mine: MyRunnerView): SessionsControl =>
  CONTROL_OF[`${choicesOf(mine).length > 1}`];
