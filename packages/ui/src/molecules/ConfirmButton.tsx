import type { ComponentProps } from 'react';
import { AlertDialog, AlertDialogTrigger } from '@tillerly/ui/atoms/alert-dialog';
import { BusyButton } from './BusyButton';
import { ConfirmContent, type ConfirmContentProps } from './ConfirmDialog';

type ConfirmButtonProps = Omit<ComponentProps<typeof BusyButton>, 'onClick' | 'title'> &
  ConfirmContentProps;

// A button that asks before doing something hard to undo.
export const ConfirmButton = ({
  title,
  description,
  confirmLabel,
  dismissLabel,
  destructive,
  onConfirm,
  children,
  ...props
}: ConfirmButtonProps) => (
  <AlertDialog>
    <AlertDialogTrigger asChild>
      <BusyButton {...props}>{children}</BusyButton>
    </AlertDialogTrigger>
    <ConfirmContent
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      dismissLabel={dismissLabel}
      destructive={destructive}
      onConfirm={onConfirm}
    />
  </AlertDialog>
);
