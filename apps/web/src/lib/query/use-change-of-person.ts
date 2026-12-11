import { useMutation, useQueryClient } from '@tanstack/react-query';

// A write that changes who is asking — signing in or out, joining, accepting an invitation (D115) —:
// every read was the person's before, so none is kept, and each is read again by whoever asks for it.
// Not useWrite's prefixes: no prefix names "everything a person read".
export const useChangeOfPerson = <TInput, TOutput>(
  mutationFn: (input: TInput) => Promise<TOutput>,
) => {
  const client = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => client.removeQueries() });
};
