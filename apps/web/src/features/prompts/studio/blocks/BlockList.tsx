import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { UseQueryResult } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { Skeleton } from '@tillerly/ui/atoms/skeleton';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { Notice } from '@tillerly/ui/molecules/Notice';
import { Async } from '@tillerly/ui/organisms/Async';
import { BlockRow } from './BlockRow';
import { blockGroupsOf, emptyLineOf, type BlockGroup, type OriginFilter } from './blocks';
import type { BlockInsertion } from './use-block-insertion';
import type { PromptBlockView } from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';

// While the blocks are read: six rows of their shape (07-PROMPTS.md, The Studio's states).
const SKELETON_ROWS = 6;

const BlockSkeletons = () => (
  <div className="flex flex-col gap-2 p-2">
    {Array.from({ length: SKELETON_ROWS }, (_, index) => (
      <Skeleton key={index} className="h-9 w-full" />
    ))}
  </div>
);

// The panel's own failure: the editor stays usable, the text untouched.
const BlocksNotRead = ({ onRetry }: { onRetry: () => void }) => {
  const { t } = useTranslation('prompts');
  return (
    <div className="p-2">
      <Notice
        level="error"
        title={t('studio.blockLibrary.error')}
        action={
          <Button variant="outline" size="sm" onClick={onRetry}>
            {t('studio.blockLibrary.retry')}
          </Button>
        }
      />
    </div>
  );
};

// No block to show: none matches the search — Clear the search —, or none at all.
const NoBlock = ({ q, onClear }: { q: string; onClear: () => void }) => {
  const { t } = useTranslation('prompts');
  const clear = (
    <Button variant="outline" size="sm" onClick={onClear}>
      {t('studio.blockLibrary.clear')}
    </Button>
  );
  return <EmptyState action={q === '' ? undefined : clear}>{emptyLineOf(q)}</EmptyState>;
};

interface GroupProps {
  group: BlockGroup;
  insertion: BlockInsertion;
  onEdit: (block: PromptBlockView) => void;
}

const Group = ({ group, insertion, onEdit }: GroupProps) => (
  <section aria-label={group.title} className="flex flex-col">
    <h3 className="px-2 pt-3 pb-1 text-xs font-medium text-text-3">{group.title}</h3>
    <ul className="flex flex-col gap-0.5">
      {group.blocks.map((block) => (
        <BlockRow
          key={`${block.origin}:${block.id}`}
          block={block}
          insertion={insertion}
          onEdit={onEdit}
        />
      ))}
    </ul>
  </section>
);

interface BlockListProps {
  blocks: UseQueryResult<PromptBlockView[]>;
  actor: ActorType | null;
  origin: OriginFilter;
  // The search the list answers, as sent.
  q: string;
  insertion: BlockInsertion;
  onClear: () => void;
  onEdit: (block: PromptBlockView) => void;
}

// The blocks found, grouped (07-PROMPTS.md): for every actor, the other built-in ones, the member's.
export const BlockList = ({
  blocks,
  actor,
  origin,
  q,
  insertion,
  onClear,
  onEdit,
}: BlockListProps) => {
  if (blocks.isLoadingError) {
    return <BlocksNotRead onRetry={() => void blocks.refetch()} />;
  }
  return (
    <Async
      query={blocks}
      loading={<BlockSkeletons />}
      isEmpty={(data) => blockGroupsOf(data, actor, origin).length === 0}
      empty={<NoBlock q={q} onClear={onClear} />}
    >
      {(data) =>
        blockGroupsOf(data, actor, origin).map((group) => (
          <Group key={group.kind} group={group} insertion={insertion} onEdit={onEdit} />
        ))
      }
    </Async>
  );
};
