import { ToggleGroup, ToggleGroupItem } from '@tillerly/ui/atoms/toggle-group';
import { whileIdle } from '@tillerly/ui/lib/once/while-idle';
import { cn } from '@tillerly/ui/lib/utils';
import { BUSY_LOOK } from './busy-look';

// One choice among a few side by side, the one chosen black (the design's Segmented): a toggle
// group of options, named by a label or the element that labels it.
export interface SegmentedOption {
  value: string;
  label: string;
  // An option offered but not now (Day over a year of days): the reason said beside the control.
  disabled?: boolean;
}

interface SegmentedProps {
  options: readonly SegmentedOption[];
  value: string;
  // The value chosen; '' when the one chosen is pressed again, which the caller ignores.
  onChange: (value: string) => void;
  // What it chooses, for a screen reader: its name, or the id of the label that names it.
  label?: string;
  labelledBy?: string;
  disabled?: boolean;
  // Its choice is being written: the group keeps the focus, and another choice waits for it (D230).
  busy?: boolean;
  size?: 'sm' | 'default';
  className?: string;
}

// One choice among a few, side by side, the one chosen black (design/dashboard/03-COMPONENTS.md,
// Segmented): the source of the projects, a triage's schedule.
export const Segmented = ({
  options,
  value,
  onChange,
  label,
  labelledBy,
  disabled,
  busy = false,
  size = 'default',
  className,
}: SegmentedProps) => (
  <ToggleGroup
    className={cn(BUSY_LOOK, className)}
    aria-busy={busy || undefined}
    type="single"
    variant="outline"
    size={size}
    spacing={0}
    aria-label={label}
    aria-labelledby={labelledBy}
    value={value}
    onValueChange={whileIdle(busy, onChange)}
    disabled={disabled}
  >
    {options.map((option) => (
      <ToggleGroupItem
        key={option.value}
        value={option.value}
        disabled={option.disabled}
        className="min-w-12 data-[state=on]:bg-foreground data-[state=on]:text-background"
      >
        {option.label}
      </ToggleGroupItem>
    ))}
  </ToggleGroup>
);
