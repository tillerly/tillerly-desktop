import { useQuery } from '@tanstack/react-query';
import { SLOW_MS } from '@/lib/query/cadences';
import { getMe } from './api';
import { meKeys } from './keys';

// Who is asking (D116): read again on the slow cadence, so that a sign-in ended elsewhere — the
// dashboard's sign-out, at the same origin — sends the panel to its sign-in page.
export const useMe = () =>
  useQuery({ queryKey: meKeys.all, queryFn: getMe, refetchInterval: SLOW_MS });
