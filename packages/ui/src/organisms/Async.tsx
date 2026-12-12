import type { ReactNode } from 'react';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { Loading } from '@tillerly/ui/molecules/Loading';
import { StaleNotice } from '@tillerly/ui/molecules/StaleNotice';

// The four states of a query, decided once: loading, failed with nothing to show, empty, and its
// data, with one quiet line when a refresh failed.
//
// What Async reads of a query: TanStack Query's result, a single query or a paged one.
export interface QueryState<T> {
  data: T | undefined;
  error: unknown;
  isLoadingError: boolean;
  isRefetchError: boolean;
}

interface AsyncProps<T> {
  query: QueryState<T>;
  children: (data: T) => ReactNode;
  // When the data holds nothing, what is shown instead: what the list will hold, and how to fill it.
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  // Where the layout is known, a skeleton of it; one small spinner otherwise.
  loading?: ReactNode;
}

// The four states of a query, decided once: loading, failed with nothing to show, empty, and the
// data — with one quiet line when a refresh failed while the data is still on screen, which on a
// page that polls is the common failure (the API restarting under npm run dev), not the rare one.
export function Async<T>({
  query,
  children,
  isEmpty,
  empty = <EmptyState />,
  loading = <Loading />,
}: AsyncProps<T>) {
  if (query.isLoadingError) {
    return <ErrorNotice error={query.error} />;
  }
  if (query.data === undefined) {
    return <>{loading}</>;
  }
  const { data } = query;
  if (isEmpty?.(data)) {
    return <>{empty}</>;
  }
  return (
    <>
      <StaleNotice error={query.isRefetchError && query.error} />
      {children(data)}
    </>
  );
}
