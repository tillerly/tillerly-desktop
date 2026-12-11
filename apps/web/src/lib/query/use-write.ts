import { hashKey, useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';

// No reads: what a write ends, but for a delete; what its refusal makes stale, but for a write whose
// refusal says the page is behind.
const NO_READS = (): readonly QueryKey[] => [];

// A write, and the prefixes of the reads it can change: they are read again once it succeeds. The
// prefixes are stated by the feature that writes, from the key objects of the features it changes
// (a prefix over precision: a session started changes the slot, the overview and the runs).
// A delete also names the reads it ends (the record's own detail): those are stopped, not read
// again, so the page still showing the record never reads its 404 on the way out.
// A write refused because what it read changed (a session started, the record moved) names the reads
// that refusal makes stale: they are read again, so that the page shows what the refusal says.
export const useWrite = <TInput, TOutput>(
  mutationFn: (input: TInput) => Promise<TOutput>,
  invalidates: readonly QueryKey[],
  ends: (input: TInput) => readonly QueryKey[] = NO_READS,
  staleOnRefusal: (input: TInput) => readonly QueryKey[] = NO_READS,
) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onError: async (_error, input) => {
      await Promise.all(
        staleOnRefusal(input).map((queryKey) =>
          client.invalidateQueries({ queryKey, exact: true }),
        ),
      );
    },
    onSuccess: async (_output, input) => {
      const ended = ends(input);
      const endedHashes = new Set(ended.map((queryKey) => hashKey(queryKey)));
      await Promise.all(ended.map((queryKey) => client.cancelQueries({ queryKey, exact: true })));
      await Promise.all(
        invalidates.map((queryKey) =>
          client.invalidateQueries({
            queryKey,
            predicate: (query) => !endedHashes.has(query.queryHash),
          }),
        ),
      );
    },
  });
};
