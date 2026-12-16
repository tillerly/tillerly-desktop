import type {
  DesktopMachine,
  MachineConfirmed as Line,
} from '@tillerly/desktop/bridge/bridge.types';
import { useTranslation } from 'react-i18next';
import { forgetConfirmation } from '@/lib/desktop/desktop';
import { Button } from '@tillerly/ui/atoms/button';
import { date } from '@tillerly/ui/lib/format/format';
import { SettingRow } from '@tillerly/ui/molecules/SettingRow';
import { MachineRows } from './MachineRows';

// A command secret's line names the variable its command fills.
const textOf = ({ variable, command }: Line): string =>
  variable === null ? command : `$${variable} ← ${command}`;

// What this machine lets its person's Policy run outside the sandbox (D160): each line removed at once —
// asked again at the next session that needs it. Set up again since, it says that what was confirmed is
// asked again (D205).
export const MachineConfirmed = ({ machine }: { machine: DesktopMachine }) => {
  const { t } = useTranslation('machine');
  return (
    <SettingRow title={t('confirmed.title')} hint={t('confirmed.hint')}>
      <MachineRows
        none={t(machine.asksAgain ? 'confirmed.again' : 'confirmed.none')}
        rows={machine.confirmed.map((line) => ({
          key: line.id,
          text: textOf(line),
          aside: date(line.confirmedAt),
        }))}
        actions={({ key, text }) => (
          <Button
            variant="ghost"
            size="sm"
            aria-label={t('remove.named', { name: text })}
            onClick={() => forgetConfirmation(key)}
          >
            {t('remove.label')}
          </Button>
        )}
      />
    </SettingRow>
  );
};
