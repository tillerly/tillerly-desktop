import type { Namespace } from 'i18next';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@tillerly/ui/atoms/field';
import { issueSentenceOf } from '@tillerly/ui/lib/form/field-issues';
import {
  controlOf,
  descriptionIdOf,
  frameOf,
  refusalIdOf,
  type FieldFrame,
  type SchemaControl,
  type SchemaFields,
} from '@tillerly/ui/lib/form/schema-field';

interface SchemaFieldProps<F extends string> {
  // The form's refusal and its sentences (useSchemaForm's answer).
  form: SchemaFields<F>;
  // The body field the control fills: its name, written once.
  name: F;
  // A label tied to the one control; or a legend over a group of controls; or neither, for a control
  // that names itself.
  label?: ReactNode;
  legend?: ReactNode;
  description?: ReactNode;
  className?: string;
  // The control, given what ties it to its label, its description and its refusal.
  children: (control: SchemaControl) => ReactNode;
}

interface FrameProps {
  id: string;
  words: ReactNode;
  control: SchemaControl;
  className: string | undefined;
  children: ReactNode;
}

const FRAMES: Record<FieldFrame, (props: FrameProps) => ReactNode> = {
  label: ({ id, words, className, children }) => (
    <Field className={className}>
      <FieldLabel htmlFor={id}>{words}</FieldLabel>
      {children}
    </Field>
  ),
  legend: ({ words, control, className, children }) => (
    <FieldSet
      className={className}
      data-field={control.name}
      aria-describedby={control.describedBy}
    >
      <FieldLegend variant="label">{words}</FieldLegend>
      {children}
    </FieldSet>
  ),
  bare: ({ children }) => children,
};

// A field of a form checked by the contract's schema (D191): its label or legend, its control, while
// the schema refuses it its sentence, announced, right under the control, then its description — each
// tied to the control by its aria-describedby, the description read first. Its name is written once —
// and on a legend's frame (`data-field`), which the focus falls back on —, and the form's issues give it
// its sentence.
export const SchemaField = <F extends string>({
  form,
  name,
  label,
  legend,
  description,
  className,
  children,
}: SchemaFieldProps<F>) => {
  // Any bundle: the key names its namespace.
  const { t } = useTranslation<Namespace>();
  const id = useId();
  const refused = form.invalid.has(name);
  // A description given only in some cases (`cond && t(…)`) is none when it is not.
  const described = Boolean(description);
  const control = controlOf(id, name, { described, refused });
  const Frame = FRAMES[frameOf({ label, legend })];
  return (
    <Frame id={id} words={legend ?? label} control={control} className={className}>
      {children(control)}
      {refused && (
        <FieldError id={refusalIdOf(id)}>{issueSentenceOf(t, form.issues[name])}</FieldError>
      )}
      {described && <FieldDescription id={descriptionIdOf(id)}>{description}</FieldDescription>}
    </Frame>
  );
};
