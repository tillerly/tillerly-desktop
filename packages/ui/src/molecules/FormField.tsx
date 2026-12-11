import { useId, type ReactNode } from 'react';
import { Field, FieldDescription, FieldLabel } from '@tillerly/ui/atoms/field';

interface FormFieldProps {
  label: ReactNode;
  description?: ReactNode;
  className?: string;
  // The control, given the id its label points at, and the id of its description when it has one,
  // for its aria-describedby.
  children: (id: string, describedBy: string | undefined) => ReactNode;
}

// A Field with its label tied to its control, and its description to the control that passes it on.
export const FormField = ({ label, description, className, children }: FormFieldProps) => {
  const id = useId();
  const descriptionId = `${id}-description`;
  return (
    <Field className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children(id, description ? descriptionId : undefined)}
      {description && <FieldDescription id={descriptionId}>{description}</FieldDescription>}
    </Field>
  );
};
