import type { ChangeEvent, ReactNode } from 'react';
import { NativeSelect } from '@tillerly/ui/atoms/native-select';
import { whileIdle } from '@tillerly/ui/lib/once/while-idle';
import { cn } from '@tillerly/ui/lib/utils';
import { BUSY_LOOK } from './busy-look';

interface BusySelectProps {
  value: string;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
  // Its choice is being written: it keeps the focus, and another choice waits for it (D230).
  busy: boolean;
  id?: string;
  name?: string;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  children: ReactNode;
}

// A select whose choice is written to the API: while it is, aria-disabled and aria-busy, never
// disabled, so that the focus stays on it; a choice made meanwhile is ignored, the select controlled
// by its value (D230).
export const BusySelect = ({
  value,
  onChange,
  busy,
  id,
  name,
  className,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  children,
}: BusySelectProps) => (
  <NativeSelect
    id={id}
    name={name}
    className={cn(BUSY_LOOK, className)}
    aria-label={ariaLabel}
    aria-describedby={ariaDescribedBy}
    aria-disabled={busy || undefined}
    aria-busy={busy || undefined}
    value={value}
    onChange={whileIdle(busy, onChange)}
  >
    {children}
  </NativeSelect>
);
