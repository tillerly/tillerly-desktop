import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';

// No reads: what a refusal makes stale, but for a write whose refusal says the page is behind.
const NO_READS = (): readonly QueryKey[] => [];

// A write, and the prefixes of the reads it can change: they are read again once it succeeds. The
// prefixes are stated by the feature that writes, from its key object (a prefix over precision: an
// invitation made changes the registry and the organizations' counts). A write whose refusal may have
// left something done — a block's move, two writes — names the reads its refusal makes stale too: they
// are read again, so that the page shows what is there.
export const useWrite = <TInput, TOutput>(
  mutationFn: (input: TInput) => Promise<TOutput>,
  invalidates: readonly QueryKey[],
  staleOnRefusal: (input: TInput) => readonly QueryKey[] = NO_READS,
) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onError: async (_error, input) => {
      await Promise.all(
        staleOnRefusal(input).map((queryKey) => client.invalidateQueries({ queryKey })),
      );
    },
    onSuccess: async () => {
      await Promise.all(invalidates.map((queryKey) => client.invalidateQueries({ queryKey })));
    },
  });
};
