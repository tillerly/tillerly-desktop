import { useState } from 'react';
import { newlyAskedOf, openIdsOf } from './questions';
import type { PlanQuestionView } from '@tillerly/contracts/plans/plans.types';

// How many questions the last change of the open ones asked: remembered from render to render, so
// that a poll that brings new questions says so once, and the questions there when the page opened
// are not announced. The previous ids are state compared during render, not an effect.
export const useNewlyAsked = (open: PlanQuestionView[]): number => {
  const ids = openIdsOf(open);
  const [seenIds, setSeenIds] = useState(ids);
  const [asked, setAsked] = useState(0);
  if (ids !== seenIds) {
    setSeenIds(ids);
    setAsked(newlyAskedOf({ seenIds, open }));
  }
  return asked;
};
