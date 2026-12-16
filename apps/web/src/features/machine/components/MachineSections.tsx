import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { MachineConfirmed } from './MachineConfirmed';
import { MachineLogs } from './MachineLogs';
import { MachineNotifications } from './MachineNotifications';
import { MachineSandbox } from './MachineSandbox';
import { MachineVariables } from './MachineVariables';

// The settings of the person's machine (D206), each a row: the ones needed first, the sandbox's closed.
export const MachineSections = ({ machine }: { machine: DesktopMachine }) => (
  <div className="flex flex-col">
    <MachineVariables machine={machine} />
    <MachineConfirmed machine={machine} />
    <MachineNotifications mutes={machine.mutes} />
    <MachineSandbox machine={machine} />
    <MachineLogs machine={machine} />
  </div>
);
