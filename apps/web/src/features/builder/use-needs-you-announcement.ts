import { useState } from 'react';
import { needingIdsOf, needsYouSentenceOf } from './ticket-groups';
import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';

// What the last change of the active Builder tickets brought to the member, as one sentence:
// remembered from render to render, so that a poll that makes a ticket need them says so once, and
// the tickets that needed them when the page opened are not announced. Until the list is read
// there is nothing to compare with. The previous ids are state compared during render, not an effect.
export const useNeedsYouAnnouncement = (list: BuilderTicketView[] | undefined): string => {
  const ids = list === undefined ? null : needingIdsOf(list);
  const [seenIds, setSeenIds] = useState(ids);
  const [sentence, setSentence] = useState('');
  if (ids !== null && ids !== seenIds) {
    setSeenIds(ids);
    setSentence(seenIds === null ? '' : needsYouSentenceOf({ seenIds, list: list ?? [] }));
  }
  return sentence;
};
