import type {
  DesktopMachine,
  MachineAction,
  MachineChange,
  MachineMute,
} from '@tillerly/desktop/bridge/bridge.types';
import { vi } from 'vitest';

// Tillerly Desktop's bridge as a test plays it (D206): the machine it tells, told again when the test
// changes it, and what the page asked — each change answered as the test chose, done unless it says.
export const stubDesktopBridge = (machine: DesktopMachine) => {
  let tell: (next: DesktopMachine) => void = () => undefined;
  const asked = {
    actions: [] as MachineAction[],
    changes: [] as MachineChange[],
    mutes: [] as MachineMute[],
    forgotten: [] as string[],
  };
  const bridge = {
    asked,
    // What the application answers a change: done, or not — not confirmed, or refused.
    done: true,
    tell: (next: DesktopMachine) => tell(next),
  };
  vi.stubGlobal('tillerlyDesktop', {
    onMachine: (listener: (next: DesktopMachine) => void) => {
      tell = listener;
      listener(machine);
      return () => undefined;
    },
    actOnMachine: (action: MachineAction) => void asked.actions.push(action),
    changeMachine: (change: MachineChange) => {
      asked.changes.push(change);
      return Promise.resolve(bridge.done);
    },
    muteNotification: (change: MachineMute) => void asked.mutes.push(change),
    forgetConfirmation: (id: string) => void asked.forgotten.push(id),
    // Nothing of an update nor of the start is told: the frame around a page follows them too.
    onUpdate: () => () => undefined,
    onStart: () => () => undefined,
  });
  return bridge;
};
