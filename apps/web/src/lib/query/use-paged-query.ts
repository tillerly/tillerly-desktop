import { useInfiniteQuery, type QueryKey } from '@tanstack/react-query';
import { LIVE_MS } from './cadences';
import { pageInTurn } from './page-in-turn';
import type { Page } from '@tillerly/contracts/common/common.types';

// A list the API sends by pages, read with TanStack Query: the function that reads one page before
// a cursor, and the hook that loads the next one and reads the loaded ones again while live.
//
// One page of a list, before the cursor given (none for the first): a function of the feature's
// api.ts, the only place its path is written, typed by the contract.
export type ReadPage<T> = (before: string | undefined) => Promise<Page<T>>;

interface PagedQueryOptions<T> {
  queryKey: QueryKey;
  readPage: ReadPage<T>;
  enabled?: boolean;
}

// A list the API sends by pages (Page<T>, newest first): its data is the items of the pages loaded
// so far, fetchNextPage loads one more, and every loaded page is read again while live.
export const usePagedQuery = <T>({ queryKey, readPage, enabled = true }: PagedQueryOptions<T>) => {
  const queryFn = pageInTurn(readPage);
  return useInfiniteQuery({
    queryKey,
    queryFn,
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
    select: (data) => data.pages.flatMap((page) => page.items),
    refetchInterval: LIVE_MS,
    enabled,
  });
};
