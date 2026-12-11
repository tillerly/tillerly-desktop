import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, FieldLabel } from '@tillerly/ui/atoms/field';
import { BoundedTextarea } from '@tillerly/ui/molecules/BoundedTextarea';

interface OwnAnswerProps {
  shown: boolean;
  value: string;
  disabled: boolean;
  onChange: (own: string) => void;
}

// The member's own answer to a question, once they picked Another answer.
export const OwnAnswer = ({ shown, value, disabled, onChange }: OwnAnswerProps) => {
  const { t } = useTranslation('plans');
  const id = useId();
  if (!shown) {
    return null;
  }
  return (
    <Field>
      <FieldLabel htmlFor={id}>{t('questions.yourAnswer')}</FieldLabel>
      <BoundedTextarea
        id={id}
        rows={2}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
};
