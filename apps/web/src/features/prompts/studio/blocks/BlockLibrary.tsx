import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SEARCH_DEBOUNCE_MS, useDebouncedValue } from '@/lib/form/use-debounced-value';
import { Button } from '@tillerly/ui/atoms/button';
import { useBlocks } from '../../queries';
import { BlockDialog } from './BlockDialog';
import { BlockFilters } from './BlockFilters';
import { BlockList } from './BlockList';
import { NEW_BLOCK, type BlockEditing } from './block-form';
import type { OriginFilter } from './blocks';
import type { BlockInsertion } from './use-block-insertion';
import type { ActorPromptsView } from '@tillerly/contracts/custom-prompts/custom-prompts.types';

interface BlockLibraryProps {
  part: ActorPromptsView;
  insertion: BlockInsertion;
}

// The Block Library, the Studio's side panel when Add blocks opened it (D170, 07-PROMPTS.md): the
// blocks for the prompt's actor, searched and filtered, grouped; each inserted into the draft — at
// the cursor, or after the section chosen in Blocks — or dragged into it; New block at its foot.
// Its failure is its own: the editor stays usable.
export const BlockLibrary = ({ part, insertion }: BlockLibraryProps) => {
  const { t } = useTranslation('prompts');
  const [search, setSearch] = useState('');
  const [actor, setActor] = useState<ActorType | null>(part.actorType);
  const [origin, setOrigin] = useState<OriginFilter>('all');
  const [editing, setEditing] = useState<BlockEditing | null>(null);
  // The API is asked once the typing stops, not at every key.
  const q = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);
  const blocks = useBlocks(actor, q);
  return (
    <aside aria-label={t('studio.blocks')} className="flex h-full min-h-0 flex-col border-l">
      <h2 className="px-4 pt-3 pb-2 text-sm font-semibold">{t('studio.blocks')}</h2>
      <BlockFilters
        search={search}
        onSearch={setSearch}
        actor={actor}
        onActor={setActor}
        origin={origin}
        onOrigin={setOrigin}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        <BlockList
          blocks={blocks}
          actor={actor}
          origin={origin}
          q={q}
          insertion={insertion}
          onClear={() => setSearch('')}
          onEdit={(block) => setEditing({ kind: 'edit', block })}
        />
      </div>
      <div className="border-t p-3">
        <Button variant="outline" className="w-full" onClick={() => setEditing(NEW_BLOCK)}>
          <PlusIcon />
          {t('studio.blockLibrary.newBlock')}
        </Button>
      </div>
      <BlockDialog editing={editing} actor={part.actorType} onClose={() => setEditing(null)} />
      <p role="status" className="sr-only">
        {insertion.announced}
      </p>
    </aside>
  );
};
