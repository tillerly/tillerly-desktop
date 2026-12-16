import type { DesktopMachine, MachineChange } from '@tillerly/desktop/bridge/bridge.types';

// The path of a harness's CLI, the machine's own setting (D206): the one it names, or none — then looked up
// —, and the change a path typed asks: an empty one has it looked up again.
export const cliPathOf = ({ settings }: DesktopMachine, harness: string): string | null =>
  settings?.harnessPaths[harness] ?? null;

export const cliChangeOf = (harness: string, path: string): MachineChange =>
  path === ''
    ? { kind: 'unset_harness_path', harness }
    : { kind: 'set_harness_path', harness, path };
