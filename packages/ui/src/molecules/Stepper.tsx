import { MinusIcon, PlusIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@tillerly/ui/atoms/button';
import { pressUnlessBusy } from '@tillerly/ui/lib/once/press-unless-busy';
import { cn } from '@tillerly/ui/lib/utils';
import { BUSY_LOOK } from './busy-look';

interface StepperProps {
  value: number;
  min: number;
  max: number;
  // The next value, one step from this one.
  onChange: (next: number) => void;
  // What it counts, and the names of its two buttons, in the reader's words.
  label: string;
  decreaseLabel: string;
  increaseLabel: string;
  // Its change is being written: a press does nothing, and both buttons keep the focus.
  busy?: boolean;
}

interface StepButtonProps {
  label: string;
  // At its bound: it cannot step further.
  atBound: boolean;
  busy: boolean;
  onStep: () => void;
  children: ReactNode;
}

// One step, down or up: disabled at its bound; while the change is written, aria-disabled and
// aria-busy, never disabled, a press doing nothing (D230).
const StepButton = ({ label, atBound, busy, onStep, children }: StepButtonProps) => (
  <Button
    variant="outline"
    size="icon"
    className={BUSY_LOOK}
    aria-label={label}
    aria-disabled={busy || undefined}
    aria-busy={busy || undefined}
    disabled={atBound}
    onClick={pressUnlessBusy(busy, onStep)}
  >
    {children}
  </Button>
);

// A small whole number, one step at a time (design/dashboard/03-COMPONENTS.md, stepper): − the value
// + and a pip per step up to the most it may be, the ones taken black. The value is announced as it
// changes. While its change is written its buttons are aria-disabled, never disabled: the focus stays
// on the one pressed, and an Enter once it is written steps again.
export const Stepper = ({
  value,
  min,
  max,
  onChange,
  label,
  decreaseLabel,
  increaseLabel,
  busy = false,
}: StepperProps) => (
  <div role="group" aria-label={label} className="flex items-center gap-3">
    <StepButton
      label={decreaseLabel}
      atBound={value <= min}
      busy={busy}
      onStep={() => onChange(value - 1)}
    >
      <MinusIcon />
    </StepButton>
    <output aria-live="polite" className="w-6 text-center text-lg tabular-nums">
      {value}
    </output>
    <StepButton
      label={increaseLabel}
      atBound={value >= max}
      busy={busy}
      onStep={() => onChange(value + 1)}
    >
      <PlusIcon />
    </StepButton>
    <span aria-hidden className="ml-2 flex gap-1">
      {Array.from({ length: max }, (_, index) => (
        <span
          key={index}
          className={cn('h-1 w-4 rounded-full', index < value ? 'bg-success' : 'bg-muted')}
        />
      ))}
    </span>
  </div>
);
