import { useTranslation } from 'react-i18next';
import { BlockTextEditor } from '@/features/prompt-text';
import { Field, FieldTitle } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { Textarea } from '@tillerly/ui/atoms/textarea';
import type { SchemaFields } from '@tillerly/ui/lib/form/schema-field';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import type { BlockField } from '../prompt-blocks';
import type { BlockFieldsState } from '../use-block-fields';
import { BlockActorsField } from './BlockActorsField';

interface BlockFieldsProps {
  fields: BlockFieldsState;
  // The form's refusal at the last submit, and its sentences.
  form: SchemaFields<BlockField>;
}

// A built-in block's fields, New block's and Edit's (07-PROMPTS.md §3): its name, its description, its
// actors and its text, in the Studio's editor — its placeholders those of the actors checked.
export const BlockFields = ({ fields, form }: BlockFieldsProps) => {
  const { t } = useTranslation('platform');
  return (
    <>
      <SchemaField form={form} name="name" label={t('blockForm.name')}>
        {(control) => (
          <Input
            id={control.id}
            name={control.name}
            autoComplete="off"
            value={fields.name}
            onChange={(event) => fields.setName(event.target.value)}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>
      <SchemaField form={form} name="description" label={t('blockForm.blockDescription')}>
        {(control) => (
          <Textarea
            id={control.id}
            name={control.name}
            rows={2}
            value={fields.description}
            onChange={(event) => fields.setDescription(event.target.value)}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>
      <BlockActorsField chosen={fields.actors} onToggle={fields.toggleActor} form={form} />
      <Field>
        <FieldTitle>{t('blockForm.text')}</FieldTitle>
        {/* The editor names itself, and takes its attributes once: its refusal is announced. */}
        <SchemaField form={form} name="text">
          {() => (
            <BlockTextEditor
              initialText={fields.initialText}
              actors={fields.actors}
              label={t('blockForm.text')}
              onText={fields.setText}
            />
          )}
        </SchemaField>
      </Field>
    </>
  );
};
