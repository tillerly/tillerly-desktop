import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@tillerly/ui/atoms/dialog';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import { FIELD_ISSUES, parseCommandSecret } from '../form';
import { useAddCommandSecret } from '../queries';
import { AgentsField } from './AgentsField';
import { LineDialog } from './LineDialog';

interface CommandSecretFormProps {
  agent: ActorType;
  also: readonly ActorType[];
  onSaved: () => void;
}

// A variable and the command that fills it (D153): only the command is kept, never its value.
const CommandSecretForm = ({ agent, also, onSaved }: CommandSecretFormProps) => {
  const { t } = useTranslation('policies');
  const add = useAddCommandSecret();
  const [variable, setVariable] = useState('');
  const [command, setCommand] = useState('');
  const [agents, setAgents] = useState<ActorType[]>([agent]);
  const form = useSchemaForm(
    () => parseCommandSecret({ variable, command, agents }),
    (body) => add.mutate(body, { onSuccess: onSaved }),
    FIELD_ISSUES,
    add,
  );
  return (
    <form ref={form.fieldsRef} onSubmit={form.onSubmit} noValidate className="flex flex-col gap-4">
      <SchemaField
        form={form}
        name="variable"
        label={t('form.variable')}
        description={t('form.variableHint')}
      >
        {(control) => (
          <Input
            id={control.id}
            name={control.name}
            value={variable}
            className="font-mono"
            onChange={(event) => setVariable(event.target.value)}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>
      <SchemaField
        form={form}
        name="command"
        label={t('form.secretCommand')}
        description={t('form.commandHint')}
      >
        {(control) => (
          <Input
            id={control.id}
            name={control.name}
            value={command}
            className="font-mono"
            onChange={(event) => setCommand(event.target.value)}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>
      <AgentsField also={also} chosen={agents} onChange={setAgents} />
      <ErrorNotice error={add.error} />
      <DialogFooter>
        <BusyButton type="submit" busy={add.isPending}>
          {t('form.submitSecret')}
        </BusyButton>
      </DialogFooter>
    </form>
  );
};

// Adds a command secret for the tab's agent (D153, D155).
export const AddCommandSecretDialog = ({
  agent,
  also,
}: Omit<CommandSecretFormProps, 'onSaved'>) => {
  const { t } = useTranslation('policies');
  return (
    <LineDialog
      label={t('sections.secret.add')}
      prominent
      title={t('sections.secret.add')}
      description={t('sections.secret.description')}
    >
      {(onSaved) => <CommandSecretForm agent={agent} also={also} onSaved={onSaved} />}
    </LineDialog>
  );
};
