import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { useOneAtATime } from '@tillerly/ui/lib/once/use-one-at-a-time';
import { Button } from '@tillerly/ui/atoms/button';
import { Spinner } from '@tillerly/ui/atoms/spinner';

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
  children?: ReactNode;
}

// What a press does when the button is given nothing to do: nothing.
const NOTHING = (): void => undefined;

// A button that shows a spinner and stays disabled while its request runs: it cannot fire twice —
// nor in the frames before its request shows, a second press of a double click refused at once
// (useOneAtATime).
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
  children,
}: BusyButtonProps) => {
  const once = useOneAtATime<MouseEvent<HTMLButtonElement>>(onClick ?? NOTHING);
  return (
    <Button
      disabled={disabled || busy}
      onClick={onClick && once}
      type={type}
      variant={variant}
      size={size}
      className={className}
      title={title}
      aria-label={ariaLabel}
    >
      {busy && <Spinner data-icon="inline-start" />}
      {children}
    </Button>
  );
};
