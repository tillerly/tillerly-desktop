import type { MachineSettings } from '@tillerly/runner/protocol/machine-settings/machine-settings.types';
import type { MachineChangeKind, MachineStep } from './machine.types';

// What the Runner's `config` command answered: whether it did it, what it said, and the machine's
// settings after it — none when it was refused, or when its answer did not read.
export interface ConfigAnswer {
  ok: boolean;
  said: string;
  settings: MachineSettings | null;
}

// A change of the machine as the application does it: what it is about, as the dialog names it — a
// folder whole, a variable by its name, never its value —, and its steps, in order.
export interface MachineChangePlan {
  kind: MachineChangeKind;
  subject: string;
  steps: readonly MachineStep[];
}
