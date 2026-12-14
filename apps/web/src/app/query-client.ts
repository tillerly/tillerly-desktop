import { hashKey, MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { isSignedOut } from '@/features/members';
import { membersKeys } from '@/lib/query/keys/members';
import { ApiError } from '@/lib/http/client';

// The data is local and small: a read is fresh for 2 s, and read again when the window comes back.
const STALE_MS = 2_000;
const MAX_RETRIES = 1;

// A refusal will not change by asking again: never retry a 4xx. Mutations are never retried at
// all (TanStack's default): a publish that may have reached the tracker must not be sent twice.
const isRefusal = (error: Error): boolean =>
  error instanceof ApiError && error.status >= 400 && error.status < 500;

const shouldRetry = (failureCount: number, error: Error): boolean =>
  !isRefusal(error) && failureCount < MAX_RETRIES;

// The app's one client, and the one its tests configure. Any read or write refused as signed in as
// nobody (a sign-in that ended while a page was open, D115) has who is asking read again, and the
// shell opens the sign-in page at once rather than at its next read — but the read of who is asking
// itself, whose refusal the shell already reads.
export const createQueryClient = (): QueryClient => {
  const meHash = hashKey(membersKeys.me);
  const readWhoIsAskingAgain = (error: Error, queryHash?: string) => {
    if (isSignedOut(error) && queryHash !== meHash) {
      void client.invalidateQueries({ queryKey: membersKeys.me, exact: true });
    }
  };
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => readWhoIsAskingAgain(error, query.queryHash),
    }),
    mutationCache: new MutationCache({ onError: (error) => readWhoIsAskingAgain(error) }),
    defaultOptions: {
      queries: { retry: shouldRetry, refetchOnWindowFocus: true, staleTime: STALE_MS },
    },
  });
  return client;
};
