import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { SettingRow } from '@tillerly/ui/molecules/SettingRow';
import { useChangeMachine } from '../use-machine';
import type { VariableTarget } from '../variables';
import { MachineRows } from './MachineRows';
import { VariableDialog } from './VariableDialog';

// The variables the sessions of this machine get beyond PATH (D157, D206), by name: a value never leaves
// the application. One given a value is confirmed in the application's dialog; saved, what runs the
// sessions starts again.
export const MachineVariables = ({ machine }: { machine: DesktopMachine }) => {
  const { t } = useTranslation('machine');
  const change = useChangeMachine();
  const [target, setTarget] = useState<VariableTarget | null>(null);
  // Its variables are its service's, and one change is made at a time.
  const locked = !machine.installed || machine.busy || change.isPending;
  return (
    <SettingRow title={t('variables.title')} hint={t('variables.hint')}>
      <MachineRows
        none={t(machine.installed ? 'variables.none' : 'variables.notReady')}
        rows={machine.variables.map((name) => ({ key: name, text: name, aside: '••••••••' }))}
        actions={({ text: name }) => (
          <>
            <Button
              variant="ghost"
              size="sm"
              disabled={locked}
              aria-label={t('variables.changeNamed', { name })}
              onClick={() => setTarget({ kind: 'change', name })}
            >
              {t('variables.change')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={locked}
              aria-label={t('remove.named', { name })}
              onClick={() => change.mutate({ kind: 'remove_variable', name })}
            >
              {t('remove.label')}
            </Button>
          </>
        )}
      />
      <div>
        <Button
          variant="outline"
          size="sm"
          disabled={locked}
          onClick={() => setTarget({ kind: 'add' })}
        >
          <PlusIcon />
          {t('variables.add')}
        </Button>
      </div>
      <VariableDialog target={target} names={machine.variables} onClose={() => setTarget(null)} />
    </SettingRow>
  );
};
