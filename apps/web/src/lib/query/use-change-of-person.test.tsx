import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, test } from 'vitest';
import { createQueryClient } from '@/app/query-client';
import { useChangeOfPerson } from './use-change-of-person';

// `useChangeOfPerson` (D115), with the app's query client: a change of person that succeeds keeps
// none of the reads of the person before; a refused one keeps them, the person still who they were.
describe('useChangeOfPerson (D115)', () => {
  test('Given reads of the person before, when a change of person succeeds, then none is kept', async () => {
    const client = createQueryClient();
    client.setQueryData(['people', 'me'], { name: 'Ada' });
    client.setQueryData(['runs', 'list'], []);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useChangeOfPerson(() => Promise.resolve()), { wrapper });

    await act(() => result.current.mutateAsync(undefined));

    expect(client.getQueryCache().getAll()).toEqual([]);
  });

  test('Given reads of the person before, when a change of person is refused, then they are kept: the person is still who they were', async () => {
    const client = createQueryClient();
    client.setQueryData(['people', 'me'], { name: 'Ada' });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(
      () => useChangeOfPerson(() => Promise.reject(new Error('refused'))),
      { wrapper },
    );

    await act(() => result.current.mutateAsync(undefined).catch(() => undefined));

    expect(client.getQueryData(['people', 'me'])).toEqual({ name: 'Ada' });
  });
});
