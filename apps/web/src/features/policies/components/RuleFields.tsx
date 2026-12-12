import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@tillerly/ui/atoms/input';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { FIELD_ISSUES, type RuleFormValues, type TypedRuleKind } from '../form';

// The fields of a rule typed in its dialog, by its kind (`RULE_FIELDS`, D153): a command, or a
// destination's host and port, each with its hint and what it needs when refused.
export interface RuleFieldsProps {
  values: RuleFormValues;
  invalid: ReadonlySet<string>;
  onChange: (field: keyof Omit<RuleFormValues, 'agents'>, value: string) => void;
}

interface TextFieldProps extends Pick<RuleFieldsProps, 'values' | 'invalid' | 'onChange'> {
  field: 'command' | 'host' | 'port';
  label: string;
  hint?: string;
}

// A text field of a rule, its label, its hint and what it needs when refused.
const TextField = ({ field, label, hint, values, invalid, onChange }: TextFieldProps) => (
  <FormField label={label} description={hint}>
    {(id, describedBy) => (
      <>
        <Input
          id={id}
          name={field}
          value={values[field]}
          className="font-mono"
          aria-describedby={describedBy}
          aria-invalid={invalid.has(field)}
          onChange={(event) => onChange(field, event.target.value)}
        />
        <InvalidField field={field} invalid={invalid} issues={FIELD_ISSUES} />
      </>
    )}
  </FormField>
);

const CommandFields = ({ values, invalid, onChange }: RuleFieldsProps) => {
  const { t } = useTranslation('policies');
  return (
    <TextField
      field="command"
      label={t('form.command')}
      hint={t('form.commandHint')}
      values={values}
      invalid={invalid}
      onChange={onChange}
    />
  );
};

const DestinationFields = ({ values, invalid, onChange }: RuleFieldsProps) => {
  const { t } = useTranslation('policies');
  return (
    <div className="grid grid-cols-[1fr_8rem] gap-3">
      <TextField
        field="host"
        label={t('form.host')}
        hint={t('form.hostHint')}
        values={values}
        invalid={invalid}
        onChange={onChange}
      />
      <TextField
        field="port"
        label={t('form.port')}
        values={values}
        invalid={invalid}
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
