import { AlertDialog } from '@tillerly/ui/atoms/alert-dialog';
import { ConfirmContent } from './ConfirmDialog';

// The question asked when a navigation would leave a form of changes not saved: Discard goes, Keep
// editing stays, in the feature's words.
//
// The words of the question, the feature's.
export interface LeaveWords {
  title: string;
  description: string;
  confirmLabel: string;
  keepLabel: string;
}

interface LeaveChangesDialogProps {
  // Open while a navigation waits for the answer.
  asking: boolean;
  words: LeaveWords;
  onStay: () => void;
  onLeave: () => void;
}

// Leaving a form of changes not saved: Discard goes, Keep editing stays.
export const LeaveChangesDialog = ({ asking, words, onStay, onLeave }: LeaveChangesDialogProps) => {
  if (!asking) {
    return null;
  }
  return (
    <AlertDialog open onOpenChange={(open) => !open && onStay()}>
      <ConfirmContent
        title={words.title}
        description={words.description}
        confirmLabel={words.confirmLabel}
        dismissLabel={words.keepLabel}
        destructive
        onConfirm={onLeave}
      />
    </AlertDialog>
  );
};
