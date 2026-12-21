import { Switch } from '@tillerly/ui/atoms/switch';
import { whileIdle } from '@tillerly/ui/lib/once/while-idle';
import { BUSY_LOOK } from './busy-look';

interface BusySwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  // It cannot be switched (a model the harness's default locks, a project not present).
  disabled?: boolean;
  // Its change is being written: it keeps the focus, and another press waits for it (D230).
  busy: boolean;
  id?: string;
  'aria-label'?: string;
}

// A switch whose change is written to the API: while it is, aria-disabled and aria-busy, never
// disabled, so that the focus stays on it (D230).
export const BusySwitch = ({
  checked,
  onCheckedChange,
  disabled,
  busy,
  id,
  'aria-label': ariaLabel,
}: BusySwitchProps) => (
  <Switch
    id={id}
    className={BUSY_LOOK}
    aria-label={ariaLabel}
    aria-disabled={busy || undefined}
    aria-busy={busy || undefined}
    checked={checked}
    disabled={disabled}
    onCheckedChange={whileIdle(busy, onCheckedChange)}
  />
);
