import { useState } from 'react';
import type { ConfirmWords } from '@tillerly/ui/molecules/PendingConfirmDialog';
import { resolverLoweringOf, type ResolverLowering } from './form';

// A number of resolvers chosen: more is sent at once, fewer waits for the dialog's answer, which
// names the resolvers turned off.
export interface LoweringConfirm {
  choose: (next: number) => void;
  // The dialog's words while a lowering waits; none otherwise.
  words: ConfirmWords | null;
  confirm: () => void;
  cancel: () => void;
}

export const useLoweringConfirm = (
  current: number,
  wordsOf: (lowering: ResolverLowering) => ConfirmWords,
  onSend: (next: number) => void,
): LoweringConfirm => {
  const [pending, setPending] = useState<{ next: number; lowering: ResolverLowering } | null>(null);
  return {
    choose: (next) => {
      const lowering = resolverLoweringOf(current, next);
      if (lowering === null) {
        onSend(next);
        return;
      }
      setPending({ next, lowering });
    },
    words: pending && wordsOf(pending.lowering),
    confirm: () => {
      onSend(pending?.next ?? current);
      setPending(null);
    },
    cancel: () => setPending(null),
  };
};
