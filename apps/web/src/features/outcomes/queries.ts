import type { OutcomesQuery } from '@tillerly/contracts/outcomes/outcomes.types';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { SLOW_MS } from '@/lib/query/cadences';
import { getOutcomes } from './api';
import { outcomesKeys } from '@/lib/query/keys/outcomes';

// A scope's figures: sessions finish and tickets merge while the page is open. Another period keeps
// the figures shown until its own arrive, so that the page does not empty at each change.
export const useOutcomes = (query: OutcomesQuery) =>
  useQuery({
    queryKey: outcomesKeys.view(query),
    queryFn: () => getOutcomes(query),
    refetchInterval: SLOW_MS,
    placeholderData: keepPreviousData,
  });
