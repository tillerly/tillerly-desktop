import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@tillerly/ui/atoms/input';
import type { SchemaFields } from '@tillerly/ui/lib/form/schema-field';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import type { PolicyField, RuleFormValues, TypedRuleKind } from '../form';

// The fields of a rule typed in its dialog, by its kind (`RULE_FIELDS`, D153): a command, or a
// destination's host and port, each with its hint and, while the schema refuses it, what it needs.
export interface RuleFieldsProps {
  values: RuleFormValues;
  // The form's refusal at the last submit, and its sentences.
  form: SchemaFields<PolicyField>;
  onChange: (field: keyof Omit<RuleFormValues, 'agents'>, value: string) => void;
}

interface TextFieldProps extends Pick<RuleFieldsProps, 'values' | 'form' | 'onChange'> {
  field: 'command' | 'host' | 'port';
  label: string;
  hint?: string;
}

// A text field of a rule, its label, its hint and what it needs when refused.
const TextField = ({ field, label, hint, values, form, onChange }: TextFieldProps) => (
  <SchemaField form={form} name={field} label={label} description={hint}>
    {(control) => (
      <Input
        id={control.id}
        name={control.name}
        value={values[field]}
        className="font-mono"
        onChange={(event) => onChange(field, event.target.value)}
        aria-invalid={control.invalid}
        aria-describedby={control.describedBy}
      />
    )}
  </SchemaField>
);

const CommandFields = ({ values, form, onChange }: RuleFieldsProps) => {
  const { t } = useTranslation('policies');
  return (
    <TextField
      field="command"
      label={t('form.command')}
      hint={t('form.commandHint')}
      values={values}
      form={form}
      onChange={onChange}
    />
  );
};

const DestinationFields = ({ values, form, onChange }: RuleFieldsProps) => {
  const { t } = useTranslation('policies');
  return (
    <div className="grid grid-cols-[1fr_8rem] gap-3">
      <TextField
        field="host"
        label={t('form.host')}
        hint={t('form.hostHint')}
        values={values}
        form={form}
        onChange={onChange}
      />
      <TextField
        field="port"
        label={t('form.port')}
        values={values}
        form={form}
        onChange={onChange}
      />
    </div>
  );
};

// The fields each kind of rule typed in its dialog reads (D153); a tool's are the picker's.
export const RULE_FIELDS: Record<TypedRuleKind, ComponentType<RuleFieldsProps>> = {
  command: CommandFields,
  destination: DestinationFields,
};
