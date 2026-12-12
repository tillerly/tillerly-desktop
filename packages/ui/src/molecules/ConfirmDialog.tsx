import type { ReactNode, RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@tillerly/ui/atoms/alert-dialog';
import { focusBackTo } from './focus-back';

// A question before an action that loses something: ConfirmContent, its title, what will be lost
// and its two answers, which ConfirmButton opens; and ConfirmDialog, the same question opened by
// something that is not a button of its own (an item of a menu), the focus given back on close.
export interface ConfirmContentProps {
  title: string;
  // What will be lost.
  description?: ReactNode;
  confirmLabel?: string;
  // The answer that changes nothing, when "Cancel" would read as the action itself.
  dismissLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCloseAutoFocus?: (event: Event) => void;
}

// The question asked before something hard to undo: what it is, what is lost, and the two answers.
export const ConfirmContent = ({
  title,
  description,
  confirmLabel,
  dismissLabel,
  destructive = false,
  onConfirm,
  onCloseAutoFocus,
}: ConfirmContentProps) => {
  const { t } = useTranslation(UI_NAMESPACE);
  return (
    <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{dismissLabel ?? t('cancel')}</AlertDialogCancel>
        <AlertDialogAction variant={destructive ? 'destructive' : 'default'} onClick={onConfirm}>
          {confirmLabel ?? t('continue')}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
};

type ConfirmDialogProps = ConfirmContentProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Where the focus goes back once it closes: the button of the menu that opened it, as the dialog
  // has no trigger of its own to return to.
  returnFocusTo: RefObject<HTMLElement | null>;
};

// The same question, opened by something that is not a button of its own: an item of a menu.
export const ConfirmDialog = ({
  open,
  onOpenChange,
  returnFocusTo,
  ...content
}: ConfirmDialogProps) => (
  <AlertDialog open={open} onOpenChange={onOpenChange}>
    <ConfirmContent {...content} onCloseAutoFocus={focusBackTo(returnFocusTo)} />
  </AlertDialog>
);
