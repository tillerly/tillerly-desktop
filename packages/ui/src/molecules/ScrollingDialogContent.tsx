import type { ComponentProps } from 'react';
import { DialogContent } from '@tillerly/ui/atoms/dialog';
import { cn } from '@tillerly/ui/lib/utils';

// A dialog whose form can be taller than the screen: it scrolls inside, a gutter from the edges,
// wider than the default from the small breakpoint up.
export const ScrollingDialogContent = ({
  className,
  ...props
}: ComponentProps<typeof DialogContent>) => (
  <DialogContent
    className={cn('max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl', className)}
    {...props}
  />
);
