import type { DesktopMachine, MachineChange } from '@tillerly/desktop/bridge/bridge.types';
import { isMachinePath } from '@/features/machine';

// The path of a harness's CLI, the machine's own setting (D206): the one it names, or none — then looked up
// —, and the change a path typed asks: an empty one has it looked up again.
export const cliPathOf = ({ settings }: DesktopMachine, harness: string): string | null =>
  settings?.harnessPaths[harness] ?? null;

// Whether a path typed is one the application does not take — neither absolute nor under the home —,
// said beside the field, so that Save never greys out in silence; nothing typed is the CLI looked up.
export const cliPathRefused = (path: string): boolean => path !== '' && !isMachinePath(path);

export const cliChangeOf = (harness: string, path: string): MachineChange =>
  path === ''
    ? { kind: 'unset_harness_path', harness }
    : { kind: 'set_harness_path', harness, path };
