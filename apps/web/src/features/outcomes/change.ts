import type { Better } from './metrics';

// A figure beside the previous period's: which way it moved, by how much, and whether that is
// better or worse for it.

export type ChangeDirection = 'up' | 'down' | 'flat';

export type ChangeTone = 'better' | 'worse' | 'neutral';

export interface FigureChange {
  direction: ChangeDirection;
  // The change as a share of the previous figure: 0.08 is 8% more.
  ratio: number;
  tone: ChangeTone;
}

const TONE: Record<Better, Record<ChangeDirection, ChangeTone>> = {
  up: { up: 'better', down: 'worse', flat: 'neutral' },
  down: { up: 'worse', down: 'better', flat: 'neutral' },
  neither: { up: 'neutral', down: 'neutral', flat: 'neutral' },
};

const directionOf = (difference: number): ChangeDirection => {
  if (difference === 0) {
    return 'flat';
  }
  return difference > 0 ? 'up' : 'down';
};

// None when either figure is missing, or when the previous one is 0: no share of nothing.
export const changeOf = (
  current: number | null,
  previous: number | null,
  better: Better,
): FigureChange | null => {
  if (current === null || previous === null || previous === 0) {
    return null;
  }
  const direction = directionOf(current - previous);
  return {
    direction,
    ratio: Math.abs(current - previous) / Math.abs(previous),
    tone: TONE[better][direction],
  };
};
