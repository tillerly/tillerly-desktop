import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { AddPolicyRuleBody, PolicyView } from '@tillerly/contracts/policies/policies.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@tillerly/ui/atoms/dialog';
import { Input } from '@tillerly/ui/atoms/input';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { FIELD_ISSUES, parseToolPick, withToolPick, type ToolPickValues } from '../form';
import { useAddToolRules } from '../queries';
import { heldToolsOf, pickableConnectorsOf } from '../servers';
import { AgentsField } from './AgentsField';
import { LineDialog } from './LineDialog';
import { ToolPicker } from './ToolPicker';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';

interface ToolPickFormProps {
  view: PolicyView;
  agent: ActorType;
  also: readonly ActorType[];
  connectors: readonly ConnectorView[];
  seed: ToolPickValues;
  onSaved: () => void;
}

// A connector, its tools ticked from its server's list or one typed by its name, and the other agents
// they are also for: a rule each, checked by the contract's schema first, then by the API.
const ToolPickForm = ({ view, agent, also, connectors, seed, onSaved }: ToolPickFormProps) => {
  const { t } = useTranslation('policies');
  const add = useAddToolRules();
  const [values, setValues] = useState<ToolPickValues>(seed);
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<AddPolicyRuleBody[], HTMLFormElement>(
    () => parseToolPick(values),
    (bodies) => add.mutate(bodies, { onSuccess: onSaved }),
  );
  const connector = connectors.find(({ id }) => id === values.connectorId);
  return (
    <form ref={fieldsRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FormField label={t('form.connector')}>
        {(id) => (
          <>
            <NativeSelect
              id={id}
              name="connectorId"
              value={values.connectorId}
              aria-invalid={invalid.has('connectorId')}
              onChange={(event) =>
                setValues((current) =>
                  withToolPick(current, { connectorId: event.target.value, picked: [] }),
                )
              }
            >
              <NativeSelectOption value="">{t('form.chooseConnector')}</NativeSelectOption>
              {pickableConnectorsOf(view, agent, connectors).map((option) => (
                <NativeSelectOption key={option.id} value={option.id}>
                  {option.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <InvalidField field="connectorId" invalid={invalid} issues={FIELD_ISSUES} />
          </>
        )}
      </FormField>
      <ToolPicker
        connectorId={values.connectorId}
        held={heldToolsOf(view, agent, connector?.key ?? '')}
        picked={values.picked}
        onChange={(picked) => setValues((current) => withToolPick(current, { picked }))}
      />
      <FormField label={t('picker.byName')} description={t('form.toolHint')}>
        {(id, describedBy) => (
          <>
            <Input
              id={id}
              name="byName"
              value={values.byName}
              className="font-mono"
              aria-describedby={describedBy}
              aria-invalid={invalid.has('byName')}
              onChange={(event) =>
                setValues((current) => withToolPick(current, { byName: event.target.value }))
              }
            />
            <InvalidField field="byName" invalid={invalid} issues={FIELD_ISSUES} />
          </>
        )}
      </FormField>
      <InvalidField field="tools" invalid={invalid} issues={FIELD_ISSUES} />
      <AgentsField
        also={also}
        chosen={values.agents}
        onChange={(agents) => setValues((current) => withToolPick(current, { agents }))}
      />
      <ErrorNotice error={add.error} />
      <DialogFooter>
        <BusyButton type="submit" busy={add.isPending}>
          {t('form.submit')}
        </BusyButton>
      </DialogFooter>
    </form>
  );
};

interface AllowToolDialogProps {
  view: PolicyView;
  agent: ActorType;
  also: readonly ActorType[];
  connectors: readonly ConnectorView[];
  // What it opens with: no connector for a section's Allow, a refused tool's for its line's.
  seed: ToolPickValues;
  prominent: boolean;
  label: string;
}

// Allows tools of one of the member's connectors for the tab's agent (D155).
export const AllowToolDialog = (props: AllowToolDialogProps) => {
  const { t } = useTranslation('policies');
  return (
    <LineDialog
      label={props.label}
      prominent={props.prominent}
      title={t('sections.tool.add')}
      description={t('sections.tool.description')}
    >
      {(onSaved) => (
        <ToolPickForm
          view={props.view}
          agent={props.agent}
          also={props.also}
          connectors={props.connectors}
          seed={props.seed}
          onSaved={onSaved}
        />
      )}
    </LineDialog>
  );
};
