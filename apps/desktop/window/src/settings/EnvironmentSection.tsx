import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AppView } from '@desktop/app/runner-app.interface';
import { Button } from '@tillerly/ui/atoms/button';
import { rowsOf, withEdit, withoutEdit } from './environment';
import type { RowAction, VariableTarget } from './settings.types';
import { Section } from './Section';
import { VariableDialog } from './VariableDialog';
import { useEdits } from './use-edits';
import { VariableRows } from './VariableRows';

// Environment of the sessions: what the Runner gives its sessions beyond PATH, by name, a value
// never shown; a variable added, changed — its value typed again — or removed, then saved, which
// writes the service again and restarts the Runner, asked first while sessions run.
export const EnvironmentSection = ({ view }: { view: AppView }) => {
  const { t } = useTranslation();
  const { edits, saving, idle, change, discard, send } = useEdits(window.runnerApp.saveEnvironment);
  const [target, setTarget] = useState<VariableTarget | null>(null);
  const rows = rowsOf(view.variables, edits);
  // Nothing is changed nor saved while a command of the app runs: one at a time.
  const editable = view.machine.installed && !saving && !view.busy;
  const waiting = idle || view.busy;
  const act = (action: RowAction, name: string) => {
    const handlers: Readonly<Record<RowAction, () => void>> = {
      change: () => setTarget({ kind: 'change', name }),
      remove: () => change(withEdit(edits, name, { kind: 'unset' })),
      undo: () => change(withoutEdit(edits, name)),
    };
    handlers[action]();
  };
  return (
    <Section
      title={t('window.environment.title')}
      description={t('window.environment.description')}
      action={
        <Button
          variant="outline"
          size="sm"
          disabled={!editable}
          onClick={() => setTarget({ kind: 'add' })}
        >
          <PlusIcon />
          {t('window.environment.add')}
        </Button>
      }
    >
      <VariableRows rows={rows} editable={editable} onAction={act} />
      {!view.machine.installed && (
        <p className="text-text-3">{t('window.environment.notInstalled')}</p>
      )}
      <div className="mt-2 flex items-center justify-between gap-3 border-t pt-3">
        <p className="text-text-3">{t('window.environment.restarts')}</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={waiting} onClick={discard}>
            {t('window.environment.discard')}
          </Button>
          <Button size="sm" disabled={waiting} onClick={() => void send()}>
            {t('window.environment.save')}
          </Button>
        </div>
      </div>
      <VariableDialog
        target={target}
        rows={rows}
        onClose={() => setTarget(null)}
        onDone={(name, value) => {
          change(withEdit(edits, name, { kind: 'set', value }));
          setTarget(null);
        }}
      />
    </Section>
  );
};
