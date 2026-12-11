import { useRef, useState, type RefObject } from 'react';
import type { PromptVersionSummary } from '@tillerly/contracts/custom-prompts/custom-prompts.types';

// A version's Restore or Activate, asked before it is done: which version is asked about, and the
// button the focus goes back to once the question closes.
export interface Asked {
  opener: RefObject<HTMLElement | null>;
  restoring: PromptVersionSummary | null;
  activating: PromptVersionSummary | null;
  restore: (version: PromptVersionSummary, from: HTMLElement | null) => void;
  activate: (version: PromptVersionSummary, from: HTMLElement | null) => void;
  close: () => void;
}

export const useAsked = (): Asked => {
  const opener = useRef<HTMLElement | null>(null);
  const [restoring, setRestoring] = useState<PromptVersionSummary | null>(null);
  const [activating, setActivating] = useState<PromptVersionSummary | null>(null);
  return {
    opener,
    restoring,
    activating,
    restore: (version, from) => {
      opener.current = from;
      setRestoring(version);
    },
    activate: (version, from) => {
      opener.current = from;
      setActivating(version);
    },
    close: () => {
      setRestoring(null);
      setActivating(null);
    },
  };
};
