import type { ComponentProps } from 'react';
import { Textarea } from '@tillerly/ui/atoms/textarea';
import { cn } from '@tillerly/ui/lib/utils';

// A textarea that grows with its text up to max-h-96, then scrolls inside: the vendored one sizes
// itself to its text (field-sizing-content) with no maximum, so a long text pushed everything under
// it off the screen and could not be scrolled. A tighter place passes its own max-h.
export const BoundedTextarea = ({ className, ...props }: ComponentProps<typeof Textarea>) => (
  <Textarea className={cn('max-h-96', className)} {...props} />
);
