import type { DesktopMachine, MachineAction } from '@tillerly/desktop/bridge/bridge.types';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { actOnMachine } from '@/lib/desktop/desktop';
import { Button } from '@tillerly/ui/atoms/button';

const VARIANT: Record<MachineAction, ComponentProps<typeof Button>['variant']> = {
  start: 'default',
  stop: 'outline',
  restart: 'outline',
  try_again: 'default',
  show_logs: 'outline',
  pair: 'default',
  cancel_pairing: 'outline',
  approve_again: 'default',
  pair_again: 'outline',
};

// Whether an action is the head's: the logs are a row of their own, and beside Try again only once the
// machine failed.
const isShownIn = (machine: DesktopMachine, action: MachineAction): boolean =>
  action !== 'show_logs' || machine.phase === 'failed';

// What the application offers of the machine now, beside its state (D206): Try again and the logs once it
// failed; with another's control plane, what runs the sessions stopped, started and paired.
export const MachineActions = ({ machine }: { machine: DesktopMachine }) => {
  const { t } = useTranslation('machine');
  return (
    <>
      {machine.actions
        .filter((action) => isShownIn(machine, action))
        .map((action) => (
          <Button key={action} variant={VARIANT[action]} onClick={() => actOnMachine(action)}>
            {t(`actions.${action}`)}
          </Button>
        ))}
    </>
  );
};
