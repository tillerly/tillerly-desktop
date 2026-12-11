import { MinusIcon, PlusIcon } from 'lucide-react';
import { Button } from '@tillerly/ui/atoms/button';
import { cn } from '@tillerly/ui/lib/utils';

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
  disabled?: boolean;
}

// A small whole number, one step at a time (design/dashboard/03-COMPONENTS.md, stepper): − the value
// + and a pip per step up to the most it may be, the ones taken black. The value is announced as it
// changes.
export const Stepper = ({
  value,
  min,
  max,
  onChange,
  label,
  decreaseLabel,
  increaseLabel,
  disabled = false,
}: StepperProps) => (
  <div role="group" aria-label={label} className="flex items-center gap-3">
    <Button
      variant="outline"
      size="icon"
      aria-label={decreaseLabel}
      disabled={disabled || value <= min}
      onClick={() => onChange(value - 1)}
    >
      <MinusIcon />
    </Button>
    <output aria-live="polite" className="w-6 text-center text-lg tabular-nums">
      {value}
    </output>
    <Button
      variant="outline"
      size="icon"
      aria-label={increaseLabel}
      disabled={disabled || value >= max}
      onClick={() => onChange(value + 1)}
    >
      <PlusIcon />
    </Button>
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
