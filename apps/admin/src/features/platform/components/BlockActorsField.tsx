import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { actorNameOf, PROMPT_ACTORS } from '@/features/prompt-text';
import { Checkbox } from '@tillerly/ui/atoms/checkbox';
import { Field, FieldLabel, FieldLegend, FieldSet } from '@tillerly/ui/atoms/field';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { BLOCK_ISSUES } from '../prompt-blocks';

interface BlockActorsFieldProps {
  chosen: readonly ActorType[];
  onToggle: (actor: ActorType) => void;
  invalid: ReadonlySet<string>;
}

// The actors a block is for (07-PROMPTS.md, For): a checkbox each, in the API's order, at least one.
export const BlockActorsField = ({ chosen, onToggle, invalid }: BlockActorsFieldProps) => {
  const { t } = useTranslation('platform');
  const id = useId();
  return (
    <FieldSet>
      <FieldLegend variant="label">{t('blockForm.actors')}</FieldLegend>
      {PROMPT_ACTORS.map((actor) => (
        <Field key={actor} orientation="horizontal">
          <Checkbox
            id={`${id}-${actor}`}
            name="actors"
            checked={chosen.includes(actor)}
            onCheckedChange={() => onToggle(actor)}
          />
          <FieldLabel htmlFor={`${id}-${actor}`} className="font-normal">
            {actorNameOf(actor)}
          </FieldLabel>
        </Field>
      ))}
      <InvalidField field="actors" invalid={invalid} issues={BLOCK_ISSUES} />
    </FieldSet>
  );
};
