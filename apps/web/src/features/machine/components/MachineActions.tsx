import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { useTranslation } from 'react-i18next';
import { actOnMachine } from '@/lib/desktop/desktop';
import { Button } from '@tillerly/ui/atoms/button';
import { ACTION_VARIANT, headActionsOf } from '../actions';

// What the application offers of the machine now, beside its state (D206): Try again and the logs once it
// failed; with another's control plane, what runs the sessions stopped, started and paired.
export const MachineActions = ({ machine }: { machine: DesktopMachine }) => {
  const { t } = useTranslation('machine');
  return (
    <>
      {headActionsOf(machine).map((action) => (
        <Button key={action} variant={ACTION_VARIANT[action]} onClick={() => actOnMachine(action)}>
          {t(`actions.${action}`)}
        </Button>
      ))}
    </>
  );
};
