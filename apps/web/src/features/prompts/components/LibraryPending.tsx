import type { PromptLibraryView } from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import type { UseQueryResult } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { Skeleton } from '@tillerly/ui/atoms/skeleton';
import { errorSentence } from '@/lib/http/error-sentence';
import { Notice } from '@tillerly/ui/molecules/Notice';

// The rows the main pane shows while the library is first read: Runs now, and two prompts.
const SKELETON_ROWS = 3;

// The library first read: its rows as skeletons; failed, what runs is unaffected, and Try again
// (07-PROMPTS.md, the Library's states).
export const LibraryPending = ({ library }: { library: UseQueryResult<PromptLibraryView> }) => {
  const { t } = useTranslation('prompts');
  if (library.isLoadingError) {
    return (
      <Notice
        level="error"
        title={t('error.description')}
        action={
          <Button variant="outline" size="sm" onClick={() => void library.refetch()}>
            {t('error.retry')}
          </Button>
        }
      >
        {errorSentence(library.error)}
      </Notice>
    );
  }
  return (
    <div role="status" aria-busy className="flex flex-col gap-3">
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <Skeleton key={index} className="h-12 w-full" />
      ))}
    </div>
  );
};
