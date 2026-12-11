import type { RefObject } from 'react';
import { ConfirmDialog } from '@tillerly/ui/molecules/ConfirmDialog';
import type { StudioState } from '../use-studio';
import { restoreWordsOf } from './history';
import { useRestore } from './use-restore';
import type {
  PromptVersionSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';

interface RestoreConfirmProps {
  prompt: PromptView;
  studio: StudioState;
  // The version chosen; none: the question is closed.
  version: PromptVersionSummary | null;
  onClose: () => void;
  // The button that opened it: a row's ⋯, or the band's Restore.
  returnFocusTo: RefObject<HTMLElement | null>;
}

// Restore, asked first: its text becomes the next version and the draft, the later versions stay.
export const RestoreConfirm = ({
  prompt,
  studio,
  version,
  onClose,
  returnFocusTo,
}: RestoreConfirmProps) => {
  const restore = useRestore(prompt, studio);
  const words = restoreWordsOf(prompt, version);
  return (
    <ConfirmDialog
      open={version !== null}
      onOpenChange={(open) => !open && onClose()}
      returnFocusTo={returnFocusTo}
      title={words.title}
      description={words.description}
      confirmLabel={words.confirmLabel}
      onConfirm={() => version !== null && restore(version)}
    />
  );
};
