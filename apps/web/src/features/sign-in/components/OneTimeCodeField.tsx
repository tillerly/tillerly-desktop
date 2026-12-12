import { useTranslation } from 'react-i18next';
import { Input } from '@tillerly/ui/atoms/input';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { CODE_DIGITS, codeDigitsOf } from '@/lib/form/code-steps';
import { CODE_ISSUES } from '../form';

interface OneTimeCodeFieldProps {
  value: string;
  onChange: (code: string) => void;
  // The fields the form it is in refused at its last submit (useSchemaForm's `invalid`): whether the
  // code is among them. The code's sentence is the field's own, whatever the form.
  invalid: ReadonlySet<string>;
}

// The code a registration or a reset sent: the input there is, its digits only, and the one the
// system offers from a message (`one-time-code`). No new dependency: shadcn's input-otp brings one.
export const OneTimeCodeField = ({ value, onChange, invalid }: OneTimeCodeFieldProps) => {
  const { t } = useTranslation('signIn');
  const codeForm = { invalid, issues: CODE_ISSUES };
  return (
    <SchemaField form={codeForm} name="code" label={t('code.label')}>
      {(control) => (
        <Input
          id={control.id}
          name={control.name}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={CODE_DIGITS}
          value={value}
          onChange={(event) => onChange(codeDigitsOf(event.target.value))}
          aria-invalid={control.invalid}
          aria-describedby={control.describedBy}
        />
      )}
    </SchemaField>
  );
};
