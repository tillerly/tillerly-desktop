import { useTranslation } from 'react-i18next';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { Async } from '@tillerly/ui/organisms/Async';
import { Page } from '@tillerly/ui/templates/Page';
import { NewBlockButton } from './components/NewBlockButton';
import { PromptBlocksTable } from './components/PromptBlocksTable';
import { useBuiltinBlocks } from './queries';

// The control panel's second page (07-PROMPTS.md §3): the built-in blocks of every member's Prompt
// Studio, in their order, and New block.
export const PromptBlocksPage = () => {
  const { t } = useTranslation('platform');
  const blocks = useBuiltinBlocks();
  return (
    <Page
      title={t('promptBlocks.title')}
      description={t('promptBlocks.description')}
      actions={<NewBlockButton />}
    >
      <Async
        query={blocks}
        isEmpty={(list) => list.length === 0}
        empty={<EmptyState>{t('promptBlocks.empty')}</EmptyState>}
      >
        {(list) => <PromptBlocksTable blocks={list} />}
      </Async>
    </Page>
  );
};
