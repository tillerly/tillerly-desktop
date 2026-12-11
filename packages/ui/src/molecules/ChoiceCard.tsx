import type { ReactNode } from 'react';
import { Field, FieldContent, FieldLabel, FieldTitle } from '@tillerly/ui/atoms/field';
import { RadioGroupItem } from '@tillerly/ui/atoms/radio-group';

interface ChoiceCardProps {
  id: string;
  value: string;
  title: ReactNode;
  // What explains the choice, under its title.
  children?: ReactNode;
  // A choice not offered now: shown, and not taken.
  disabled?: boolean;
}

// The card chosen: pale green, its border soft green (D148); the radio's dot stays black.
const CHOSEN = 'has-data-checked:border-success-soft has-data-checked:bg-selected';

// One answer of a question, as a card the whole of which picks it.
export const ChoiceCard = ({ id, value, title, children, disabled = false }: ChoiceCardProps) => (
  <FieldLabel htmlFor={id} className={CHOSEN}>
    <Field orientation="horizontal" data-disabled={disabled || undefined}>
      <RadioGroupItem value={value} id={id} disabled={disabled} />
      <FieldContent>
        <FieldTitle>{title}</FieldTitle>
        {children}
      </FieldContent>
    </Field>
  </FieldLabel>
);
