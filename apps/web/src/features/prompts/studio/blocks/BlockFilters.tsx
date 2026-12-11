import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { PROMPT_BLOCK_QUERY_MAX_LENGTH } from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.constants';
import { useTranslation } from 'react-i18next';
import { Input } from '@tillerly/ui/atoms/input';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { Segmented } from '@tillerly/ui/molecules/Segmented';
import { actorNameOf, PROMPT_ACTORS } from '../../library';
import {
  actorFilterOf,
  actorFilterValueOf,
  EVERY_ACTOR,
  originFilterOf,
  originOptionsOf,
  type OriginFilter,
} from './blocks';

interface BlockFiltersProps {
  search: string;
  onSearch: (search: string) => void;
  actor: ActorType | null;
  onActor: (actor: ActorType | null) => void;
  origin: OriginFilter;
  onOrigin: (origin: OriginFilter) => void;
}

// What the panel shows: a search of the blocks' names and descriptions, the actor they are for — the
// prompt's at first —, and All, Built-in or Yours.
export const BlockFilters = ({
  search,
  onSearch,
  actor,
  onActor,
  origin,
  onOrigin,
}: BlockFiltersProps) => {
  const { t } = useTranslation('prompts');
  return (
    <div className="flex flex-col gap-2 px-3 pb-2">
      <Input
        type="search"
        aria-label={t('studio.blockLibrary.search')}
        placeholder={t('studio.blockLibrary.search')}
        maxLength={PROMPT_BLOCK_QUERY_MAX_LENGTH}
        value={search}
        onChange={(event) => onSearch(event.target.value)}
      />
      <NativeSelect
        size="sm"
        className="w-full"
        aria-label={t('studio.blockLibrary.actor')}
        value={actorFilterValueOf(actor)}
        onChange={(event) => onActor(actorFilterOf(event.target.value))}
      >
        <NativeSelectOption value={EVERY_ACTOR}>
          {t('studio.blockLibrary.everyActor')}
        </NativeSelectOption>
        {PROMPT_ACTORS.map((each) => (
          <NativeSelectOption key={each} value={each}>
            {actorNameOf(each)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <Segmented
        label={t('studio.blockLibrary.origin')}
        size="sm"
        options={originOptionsOf()}
        value={origin}
        onChange={(value) => onOrigin(originFilterOf(value, origin))}
      />
    </div>
  );
};
