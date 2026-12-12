import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { useTranslation } from 'react-i18next';
import { actorNameOf, PROMPT_ACTORS } from '@/features/prompt-text';
import { Checkbox } from '@tillerly/ui/atoms/checkbox';
import { Field, FieldLabel } from '@tillerly/ui/atoms/field';
import type { SchemaFields } from '@tillerly/ui/lib/form/schema-field';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import type { BlockField } from '../prompt-blocks';

interface BlockActorsFieldProps {
  chosen: readonly ActorType[];
  onToggle: (actor: ActorType) => void;
  form: SchemaFields<BlockField>;
}

// The actors a block is for (07-PROMPTS.md, For): a checkbox each, in the API's order, at least one;
// the group described by its refusal.
export const BlockActorsField = ({ chosen, onToggle, form }: BlockActorsFieldProps) => {
  const { t } = useTranslation('platform');
  return (
    <SchemaField form={form} name="actors" legend={t('blockForm.actors')}>
      {(control) =>
        PROMPT_ACTORS.map((actor) => (
          <Field key={actor} orientation="horizontal">
            <Checkbox
              id={`${control.id}-${actor}`}
              name={control.name}
              aria-invalid={control.invalid}
              checked={chosen.includes(actor)}
              onCheckedChange={() => onToggle(actor)}
            />
            <FieldLabel htmlFor={`${control.id}-${actor}`} className="font-normal">
              {actorNameOf(actor)}
            </FieldLabel>
          </Field>
        ))
      }
    </SchemaField>
  );
};
