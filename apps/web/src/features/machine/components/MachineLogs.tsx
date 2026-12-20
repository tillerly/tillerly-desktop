import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { useTranslation } from 'react-i18next';
import { actOnMachine } from '@/lib/desktop/desktop';
import { Button } from '@tillerly/ui/atoms/button';
import { SettingRow } from '@tillerly/ui/molecules/SettingRow';

// Where the logs are read by a command (systemd's journal): the command, which the person types; else the
// button the system opens them with — none until it has run once —, and why they did not open last time.
const LogsWay = ({ machine }: { machine: DesktopMachine }) => {
  const { t } = useTranslation('machine');
  const { command, notOpened } = machine.logs;
  if (command !== null) {
    return (
      <div className="flex flex-col gap-1">
        <p className="text-sm text-text-2">{t('logs.command')}</p>
        <code className="font-mono text-xs break-all select-all">{command}</code>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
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
      {notOpened !== null && (
        <p role="alert" className="text-sm text-destructive">
          {t('logs.notOpened', { reason: notOpened })}
        </p>
      )}
    </div>
  );
};

// The logs of what runs the sessions.
export const MachineLogs = ({ machine }: { machine: DesktopMachine }) => {
  const { t } = useTranslation('machine');
  return (
    <SettingRow title={t('logs.title')} hint={t('logs.hint')}>
      <LogsWay machine={machine} />
    </SettingRow>
  );
};
