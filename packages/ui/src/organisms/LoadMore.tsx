import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { nextPageErrorOf, type NextPageState } from './next-page';

// A list the API sends by pages, as TanStack Query's paged result tells it.
export interface PagedList extends NextPageState {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
}

const LoadMoreButton = ({ list }: { list: PagedList }) => {
  const { t } = useTranslation(UI_NAMESPACE);
  if (!list.hasNextPage) {
    return null;
  }
  return (
    <div className="flex justify-center pt-4">
      <BusyButton
        variant="outline"
        size="sm"
        busy={list.isFetchingNextPage}
        onClick={() => void list.fetchNextPage()}
      >
        {t('loadMore')}
      </BusyButton>
    </div>
  );
};

// Under a list the API sends by pages: loads the next page, disappears after the last one, and
// says why the page it asked for did not come.
export const LoadMore = ({ list }: { list: PagedList }) => (
  <>
    <LoadMoreButton list={list} />
    <ErrorNotice error={nextPageErrorOf(list)} />
  </>
);
