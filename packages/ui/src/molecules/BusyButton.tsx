import type { ComponentProps } from 'react';
import { Button } from '@tillerly/ui/atoms/button';
import { Spinner } from '@tillerly/ui/atoms/spinner';

type BusyButtonProps = ComponentProps<typeof Button> & { busy?: boolean };

// A button that shows a spinner and stays disabled while its request runs: it cannot fire twice.
export const BusyButton = ({ busy = false, disabled, children, ...props }: BusyButtonProps) => (
  <Button disabled={disabled || busy} {...props}>
    {busy && <Spinner data-icon="inline-start" />}
    {children}
  </Button>
);
