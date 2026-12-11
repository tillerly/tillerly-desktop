import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { AddCommandSecretBody } from '@tillerly/contracts/policies/policies.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@tillerly/ui/atoms/dialog';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { useSchemaForm } from '@/lib/form/use-schema-form';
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
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<AddCommandSecretBody, HTMLFormElement>(
    () => parseCommandSecret({ variable, command, agents }),
    (body) => add.mutate(body, { onSuccess: onSaved }),
  );
  return (
    <form ref={fieldsRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FormField label={t('form.variable')} description={t('form.variableHint')}>
        {(id, describedBy) => (
          <>
            <Input
              id={id}
              name="variable"
              value={variable}
              className="font-mono"
              aria-describedby={describedBy}
              aria-invalid={invalid.has('variable')}
              onChange={(event) => setVariable(event.target.value)}
            />
            <InvalidField field="variable" invalid={invalid} issues={FIELD_ISSUES} />
          </>
        )}
      </FormField>
      <FormField label={t('form.secretCommand')} description={t('form.commandHint')}>
        {(id, describedBy) => (
          <>
            <Input
              id={id}
              name="command"
              value={command}
              className="font-mono"
              aria-describedby={describedBy}
              aria-invalid={invalid.has('command')}
              onChange={(event) => setCommand(event.target.value)}
            />
            <InvalidField field="command" invalid={invalid} issues={FIELD_ISSUES} />
          </>
        )}
      </FormField>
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
