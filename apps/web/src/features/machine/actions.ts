import type { DesktopMachine, MachineAction } from '@tillerly/desktop/bridge/bridge.types';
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
