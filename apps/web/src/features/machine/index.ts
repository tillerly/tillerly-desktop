// The barrel of the machine feature: the person's machine as Tillerly Desktop tells it (D206) — read and
// changed through the bridge, nothing of the API —, its settings as rows, its actions and what it warns
// of. Settings › This machine draws them, and Harness sets the CLI's path.
export { MachineActions } from './components/MachineActions';
export { MachineNotices } from './components/MachineNotices';
export { MachineSections } from './components/MachineSections';
export { isMachinePath } from './folders';
export { type MachineRead, useChangeMachine, useMachine } from './use-machine';
