import type { ComponentProps, MouseEvent, ReactNode, Ref } from 'react';
import { pressUnlessBusy } from '@tillerly/ui/lib/once/press-unless-busy';
import { useOneAtATime } from '@tillerly/ui/lib/once/use-one-at-a-time';
import { Button } from '@tillerly/ui/atoms/button';
import { Spinner } from '@tillerly/ui/atoms/spinner';
import { cn } from '@tillerly/ui/lib/utils';
import { BUSY_LOOK } from './busy-look';
import { showsContent } from './busy-content';

type ButtonProps = ComponentProps<typeof Button>;

// What a busy button is given, each forwarded to its Button by name: no prop passed on unseen.
interface BusyButtonProps {
  busy?: boolean;
  disabled?: boolean;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  type?: ButtonProps['type'];
  variant?: NonNullable<ButtonProps['variant']>;
  size?: NonNullable<ButtonProps['size']>;
  className?: string;
  title?: string;
  'aria-label'?: string;
  // A button that opens a list to choose from (a popover's trigger) says so.
  role?: 'combobox';
  // What a trigger that wraps it gives it (AlertDialogTrigger asChild): its ref — the element the focus
  // comes back to once the dialog closes — and the state it announces.
  ref?: Ref<HTMLButtonElement>;
  'aria-haspopup'?: ButtonProps['aria-haspopup'];
  'aria-expanded'?: ButtonProps['aria-expanded'];
  'aria-controls'?: string;
  'data-state'?: string;
  children?: ReactNode;
}

// What a press does when the button is given nothing to do: nothing.
const NOTHING = (): void => undefined;

// A button that shows a spinner while its request runs — in its icon's place on an icon's size —, and cannot fire twice — a press while busy
// does nothing (pressUnlessBusy), nor in the frames before its request shows, a second press of a
// double click refused at once (useOneAtATime). Busy, it is aria-disabled and aria-busy, never
// disabled: the focus stays on it, and an Enter once the request is over presses it again.
export const BusyButton = ({
  busy = false,
  disabled,
  onClick,
  type,
  variant,
  size,
  className,
  title,
  'aria-label': ariaLabel,
  role,
  ref,
  'aria-haspopup': ariaHaspopup,
  'aria-expanded': ariaExpanded,
  'aria-controls': ariaControls,
  'data-state': dataState,
  children,
}: BusyButtonProps) => {
  const once = useOneAtATime<MouseEvent<HTMLButtonElement>>(onClick ?? NOTHING);
  return (
    <Button
      ref={ref}
      disabled={disabled}
      aria-disabled={busy || undefined}
      aria-busy={busy || undefined}
      onClick={pressUnlessBusy(busy, once)}
      type={type}
      variant={variant}
      size={size}
      className={cn(BUSY_LOOK, className)}
      title={title}
      aria-label={ariaLabel}
      role={role}
      aria-haspopup={ariaHaspopup}
      aria-expanded={ariaExpanded}
      aria-controls={ariaControls}
      data-state={dataState}
    >
      {busy && <Spinner data-icon="inline-start" />}
      {showsContent(busy, size) && children}
    </Button>
  );
};
