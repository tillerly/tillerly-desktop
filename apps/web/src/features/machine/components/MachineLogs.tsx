import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { useTranslation } from 'react-i18next';
import { actOnMachine } from '@/lib/desktop/desktop';
import { Button } from '@tillerly/ui/atoms/button';
import { SettingRow } from '@tillerly/ui/molecules/SettingRow';

// The logs of what runs the sessions, opened by the system; none until it has run once.
export const MachineLogs = ({ machine }: { machine: DesktopMachine }) => {
  const { t } = useTranslation('machine');
  return (
    <SettingRow title={t('logs.title')} hint={t('logs.hint')}>
      <div>
        <Button
          variant="outline"
          size="sm"
          disabled={!machine.actions.includes('show_logs')}
          onClick={() => actOnMachine('show_logs')}
        >
          {t('actions.show_logs')}
        </Button>
      </div>
    </SettingRow>
  );
};
