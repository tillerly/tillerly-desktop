import type { ComponentProps } from 'react';
import type { Button } from '@tillerly/ui/atoms/button';

type ButtonSize = NonNullable<ComponentProps<typeof Button>['size']>;

// Which sizes of a button keep their own content beside a spinner: a label's; an icon's square holds
// one glyph.
const KEEPS_CONTENT: Record<ButtonSize, boolean> = {
  default: true,
  xs: true,
  sm: true,
  lg: true,
  icon: false,
  'icon-xs': false,
  'icon-sm': false,
  'icon-lg': false,
};

// Whether a busy button's own content stays beside its spinner: always idle; busy, a label does and an
// icon alone gives way to it (D230).
export const showsContent = (busy: boolean, size: ButtonSize = 'default'): boolean =>
  !busy || KEEPS_CONTENT[size];
