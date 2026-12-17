import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, describe, expect, test } from 'vitest';
import type { Page } from '@tillerly/contracts/common/common.types';
import { createQueryClient } from '@/app/query-client';
import { shownTenant, showTenant } from '@/lib/http/tenant';
import { inTenant } from './tenant-key';
import { usePagedQuery } from './use-paged-query';

// `usePagedQuery` read again when another tenant is shown meanwhile (D174): the pages are asked one
// after the other in the tenant shown, so a list half read stops there, asks nothing more and keeps
// what it had — never the rows of one tenant among another's.
const PAGES = 2;

// Each read answered in the tenant shown when it is asked, as lib/http sends it; held while `gate` is.
const pagesOf = () => {
  const asked: string[] = [];
  const gate = { held: Promise.resolve() };
  const readPage = async (before: string | undefined): Promise<Page<string>> => {
    const tenant = shownTenant() ?? 'none';
    const page = Number(before ?? 1);
    asked.push(`${tenant}:${page}`);
    await gate.held;
    return { items: [`${tenant}:${page}`], next: page < PAGES ? String(page + 1) : null };
  };
  return { asked, gate, readPage };
};

const listKey = () => inTenant(['paged', 'list']);

const wrapperOf =
  (client: QueryClient) =>
  ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );

afterEach(() => showTenant(null));

describe('usePagedQuery', () => {
  test('Given two pages of a tenant being read again, when another tenant is shown before the second is asked, then the first tenant’s list keeps its own rows, and no page of the other is put in it', async () => {
    const { asked, gate, readPage } = pagesOf();
    const client = createQueryClient();
    showTenant('acme');
    const { result, rerender, unmount } = renderHook(
      () => usePagedQuery({ queryKey: listKey(), readPage }),
      { wrapper: wrapperOf(client) },
    );
    await waitFor(() => expect(result.current.data).toEqual(['acme:1']));
    await act(() => result.current.fetchNextPage());
    await waitFor(() => expect(result.current.data).toEqual(['acme:1', 'acme:2']));
    const acmeKey = listKey();

    let open = (): void => undefined;
    gate.held = new Promise<void>((resolve) => (open = resolve));
    asked.splice(0);
    void client.invalidateQueries({ queryKey: acmeKey });
    await waitFor(() => expect(asked).toEqual(['acme:1']));
    showTenant('globex');
    rerender();
    open();
    await waitFor(() => expect(result.current.data).toEqual(['globex:1']));

    expect(asked).toEqual(['acme:1', 'globex:1']);
    expect(client.getQueryData(acmeKey)).toMatchObject({
      pages: [{ items: ['acme:1'] }, { items: ['acme:2'] }],
    });
    unmount();
  });
});
