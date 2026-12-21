import type {
  DesktopMachine,
  MachineAction,
  MachineChange,
} from '@tillerly/desktop/bridge/bridge.types';
import type { ComponentProps } from 'react';
import type { Button } from '@tillerly/ui/atoms/button';

type ButtonVariant = ComponentProps<typeof Button>['variant'];

// The look of each action the application offers of the machine beside its state (D206): what moves it
// on stands out.
export const ACTION_VARIANT: Record<MachineAction, ButtonVariant> = {
  start: 'default',
  stop: 'outline',
  restart: 'outline',
  try_again: 'default',
  show_logs: 'outline',
  pair: 'default',
  cancel_pairing: 'outline',
  approve_again: 'default',
  pair_again: 'outline',
  open_confirmation: 'default',
};

// Whether an action is the head's: the logs are a row of their own, and beside Try again only once the
// machine failed; a Machine confirmation's window is opened from its notice (D220).
const IN_HEAD: Record<MachineAction, (machine: DesktopMachine) => boolean> = {
  start: () => true,
  stop: () => true,
  restart: () => true,
  try_again: () => true,
  show_logs: (machine) => machine.phase === 'failed',
  pair: () => true,
  cancel_pairing: () => true,
  approve_again: () => true,
  pair_again: () => true,
  open_confirmation: () => false,
};

export const headActionsOf = (machine: DesktopMachine): MachineAction[] =>
  machine.actions.filter((action) => IN_HEAD[action](machine));

// What a change of the machine under way names: a folder by its path, a variable by its name; none for
// the others, or while none runs.
export const changeTargetOf = (pending: MachineChange | undefined): string | null => {
  if (pending === undefined) return null;
  if ('path' in pending) return pending.path;
  return 'name' in pending ? pending.name : null;
};

// A row's write while one change of the machine is made at a time (D230): busy — keeping the focus —
// when the change under way is its own, disabled while another runs or the machine cannot be changed.
export interface RowWrite {
  busy: boolean;
  disabled: boolean;
}

export const rowWriteOf = (
  locked: boolean,
  pendingTarget: string | null,
  target: string,
): RowWrite => ({
  busy: locked && pendingTarget === target,
  disabled: locked && pendingTarget !== target,
});
