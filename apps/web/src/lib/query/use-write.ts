import { hashKey, useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { applyEffects, type WriteEffect } from './effects';

// No reads: what a write ends, but for a delete; what its refusal makes stale, but for a write whose
// refusal says the page is behind.
const NO_READS = (): readonly QueryKey[] => [];

// A write, and its effects (D197): what it changed, whose reads are read again once it succeeds
// (lib/query/effects.ts says which: a session started reads the sessions, the slots and the alerts).
// A delete also names the reads it ends (the record's own detail): those are stopped, not read
// again, so the page still showing the record never reads its 404 on the way out.
// A write refused because what it read changed (a session started, the record moved) names the reads
// that refusal makes stale: they are read again, so that the page shows what the refusal says.
export const useWrite = <TInput, TOutput>(
  mutationFn: (input: TInput) => Promise<TOutput>,
  effects: readonly WriteEffect[],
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
      await applyEffects(client, effects, endedHashes);
    },
  });
};
