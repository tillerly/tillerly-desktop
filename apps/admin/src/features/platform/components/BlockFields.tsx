import { useTranslation } from 'react-i18next';
import { BlockTextEditor } from '@/features/prompt-text';
import { Field, FieldTitle } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { Textarea } from '@tillerly/ui/atoms/textarea';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { BLOCK_ISSUES } from '../prompt-blocks';
import type { BlockFieldsState } from '../use-block-fields';
import { BlockActorsField } from './BlockActorsField';

interface BlockFieldsProps {
  fields: BlockFieldsState;
  // The fields the contract's schema refused at the last submit.
  invalid: ReadonlySet<string>;
}

// A built-in block's fields, New block's and Edit's (07-PROMPTS.md §3): its name, its description, its
// actors and its text, in the Studio's editor — its placeholders those of the actors checked.
export const BlockFields = ({ fields, invalid }: BlockFieldsProps) => {
  const { t } = useTranslation('platform');
  return (
    <>
      <FormField label={t('blockForm.name')}>
        {(id) => (
          <>
            <Input
              id={id}
              name="name"
              autoComplete="off"
              value={fields.name}
              onChange={(event) => fields.setName(event.target.value)}
              aria-invalid={invalid.has('name')}
            />
            <InvalidField field="name" invalid={invalid} issues={BLOCK_ISSUES} />
          </>
        )}
      </FormField>
      <FormField label={t('blockForm.blockDescription')}>
        {(id) => (
          <>
            <Textarea
              id={id}
              name="description"
              rows={2}
              value={fields.description}
              onChange={(event) => fields.setDescription(event.target.value)}
              aria-invalid={invalid.has('description')}
            />
            <InvalidField field="description" invalid={invalid} issues={BLOCK_ISSUES} />
          </>
        )}
      </FormField>
      <BlockActorsField chosen={fields.actors} onToggle={fields.toggleActor} invalid={invalid} />
      <Field>
        <FieldTitle>{t('blockForm.text')}</FieldTitle>
        <BlockTextEditor
          initialText={fields.initialText}
          actors={fields.actors}
          label={t('blockForm.text')}
          onText={fields.setText}
        />
        <InvalidField field="text" invalid={invalid} issues={BLOCK_ISSUES} />
      </Field>
    </>
  );
};
