import type { ComponentProps } from 'react';
import { AlertDialog, AlertDialogTrigger } from '@tillerly/ui/atoms/alert-dialog';
import { BusyButton } from './BusyButton';
import { ConfirmContent, type ConfirmContentProps } from './ConfirmDialog';

type ConfirmButtonProps = Pick<
  ComponentProps<typeof BusyButton>,
  'busy' | 'disabled' | 'variant' | 'size' | 'className' | 'aria-label' | 'children'
> &
  ConfirmContentProps;

// A button that asks before doing something hard to undo. Its trigger hands the BusyButton its ref,
// so that the focus comes back to it once the question is answered or dismissed.
export const ConfirmButton = ({
  title,
  description,
  confirmLabel,
  dismissLabel,
  destructive,
  onConfirm,
  busy,
  disabled,
  variant,
  size,
  className,
  'aria-label': ariaLabel,
  children,
}: ConfirmButtonProps) => (
  <AlertDialog>
    <AlertDialogTrigger asChild>
      <BusyButton
        busy={busy}
        disabled={disabled}
        variant={variant}
        size={size}
        className={className}
        aria-label={ariaLabel}
      >
        {children}
      </BusyButton>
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
