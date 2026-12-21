import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@tillerly/ui/atoms/button';

type ButtonProps = ComponentProps<typeof Button>;

interface SwapButtonProps {
  onClick: () => void;
  variant?: NonNullable<ButtonProps['variant']>;
  size?: NonNullable<ButtonProps['size']>;
  children: ReactNode;
}

// The button that swaps a control for what replaces it — Replace, Edit —, marked so that the focus
// comes back to it once the swap returns (useSwapFocus, D230): the one writer of the attribute
// SWAP_CONTROL_ATTRIBUTE names.
export const SwapButton = ({ onClick, variant, size, children }: SwapButtonProps) => (
  <Button data-swap-control variant={variant} size={size} onClick={onClick}>
    {children}
  </Button>
);
