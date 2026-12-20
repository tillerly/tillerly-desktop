import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { PolicyView } from '@tillerly/contracts/policies/policies.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@tillerly/ui/atoms/dialog';
import { Input } from '@tillerly/ui/atoms/input';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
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
  const form = useSchemaForm(
    () => parseToolPick(values),
    (bodies) => add.mutate(bodies, { onSuccess: onSaved }),
    FIELD_ISSUES,
    add,
  );
  const connector = connectors.find(({ id }) => id === values.connectorId);
  return (
    <form ref={form.fieldsRef} onSubmit={form.onSubmit} noValidate className="flex flex-col gap-4">
      <SchemaField form={form} name="connectorId" label={t('form.connector')}>
        {(control) => (
          <NativeSelect
            id={control.id}
            name={control.name}
            value={values.connectorId}
            onChange={(event) =>
              setValues((current) =>
                withToolPick(current, { connectorId: event.target.value, picked: [] }),
              )
            }
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          >
            <NativeSelectOption value="">{t('form.chooseConnector')}</NativeSelectOption>
            {pickableConnectorsOf(view, agent, connectors).map((option) => (
              <NativeSelectOption key={option.id} value={option.id}>
                {option.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </SchemaField>
      {/* The tools chosen, ticked or typed by name: refused when there is none, below both. */}
      <SchemaField form={form} name="tools">
        {() => (
          <>
            <ToolPicker
              connectorId={values.connectorId}
              held={heldToolsOf(view, agent, connector?.key ?? '')}
              picked={values.picked}
              onChange={(picked) => setValues((current) => withToolPick(current, { picked }))}
            />
            <SchemaField
              form={form}
              name="byName"
              label={t('picker.byName')}
              description={t('form.toolHint')}
            >
              {(control) => (
                <Input
                  id={control.id}
                  name={control.name}
                  value={values.byName}
                  className="font-mono"
                  onChange={(event) =>
                    setValues((current) => withToolPick(current, { byName: event.target.value }))
                  }
                  aria-invalid={control.invalid}
                  aria-describedby={control.describedBy}
                />
              )}
            </SchemaField>
          </>
        )}
      </SchemaField>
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
