import { AlertDialog } from '@tillerly/ui/atoms/alert-dialog';
import { ConfirmContent } from './ConfirmDialog';

// The confirmation of a choice made in a field that costs something: open while the choice waits
// for a yes, closed by either answer.
//
// The words of a confirmation: what is asked, what is lost, and the answer that goes ahead.
export interface ConfirmWords {
  title: string;
  description: string;
  confirmLabel: string;
}

interface PendingConfirmDialogProps {
  // The words of the choice waiting for a yes; none when nothing waits and the dialog is closed.
  words: ConfirmWords | null;
  onConfirm: () => void;
  onCancel: () => void;
}

// A choice made in a field that asks first when it costs something — fewer resolvers, a shorter log
// retention —: open while the choice waits, and closed by either answer.
export const PendingConfirmDialog = ({ words, onConfirm, onCancel }: PendingConfirmDialogProps) => {
  if (words === null) {
    return null;
  }
  return (
    <AlertDialog open onOpenChange={(open) => !open && onCancel()}>
      <ConfirmContent {...words} destructive onConfirm={onConfirm} />
    </AlertDialog>
  );
};
