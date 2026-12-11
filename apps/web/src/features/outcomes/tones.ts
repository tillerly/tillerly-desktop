import { ArrowDownIcon, ArrowRightIcon, ArrowUpIcon, type LucideIcon } from 'lucide-react';
import type { ChangeDirection, ChangeTone } from './change';

// How a change looks: its arrow, coloured by whether it is better or worse for its figure —
// green and red on the glyph only, the words saying it too; grey when it is neither.
export const CHANGE_ICON: Record<ChangeDirection, LucideIcon> = {
  up: ArrowUpIcon,
  down: ArrowDownIcon,
  flat: ArrowRightIcon,
};

export const CHANGE_TONE_CLASS: Record<ChangeTone, string> = {
  better: 'text-success',
  worse: 'text-destructive-mark',
  neutral: 'text-muted-foreground',
};
