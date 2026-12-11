import { useTranslation } from 'react-i18next';
import { Input } from '@tillerly/ui/atoms/input';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import type { FieldIssue } from '@tillerly/ui/molecules/field-issues';
import { CODE_DIGITS, codeDigitsOf } from '@/lib/form/code-steps';

const CODE_ISSUES: Record<'code', FieldIssue> = {
  code: { key: 'signIn:code.invalid', values: { digits: CODE_DIGITS } },
};

interface OneTimeCodeFieldProps {
  value: string;
  onChange: (code: string) => void;
  invalid: ReadonlySet<string>;
}

// The code a registration or a reset sent: the input there is, its digits only, and the one the
// system offers from a message (`one-time-code`). No new dependency: shadcn's input-otp brings one.
export const OneTimeCodeField = ({ value, onChange, invalid }: OneTimeCodeFieldProps) => {
  const { t } = useTranslation('signIn');
  return (
    <FormField label={t('code.label')}>
      {(id) => (
        <>
          <Input
            id={id}
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={CODE_DIGITS}
            value={value}
            onChange={(event) => onChange(codeDigitsOf(event.target.value))}
            aria-invalid={invalid.has('code')}
          />
          <InvalidField field="code" invalid={invalid} issues={CODE_ISSUES} />
        </>
      )}
    </FormField>
  );
};
