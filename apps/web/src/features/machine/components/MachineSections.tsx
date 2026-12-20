import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { MachineConfirmed } from './MachineConfirmed';
import { MachineLogs } from './MachineLogs';
import { MachineNotifications } from './MachineNotifications';
import { MachineSandbox } from './MachineSandbox';
import { MachineVariables } from './MachineVariables';

// The settings of the person's machine (D206), each a row: the ones needed first, the sandbox's closed;
// their words by the kind of the tenant shown.
export const MachineSections = ({
  machine,
  tenantKind,
}: {
  machine: DesktopMachine;
  tenantKind: TenantKind;
}) => (
  <div className="flex flex-col">
    <MachineVariables machine={machine} />
    <MachineConfirmed machine={machine} />
    <MachineNotifications mutes={machine.mutes} tenantKind={tenantKind} />
    <MachineSandbox machine={machine} />
    <MachineLogs machine={machine} />
  </div>
);
