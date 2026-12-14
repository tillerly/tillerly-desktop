import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createElement, type ReactNode } from 'react';
import { describe, expect, test } from 'vitest';
import { createQueryClient } from '@/app/query-client';
import { apiUrl } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { invalidatedBy } from '@/test/invalidation';
import { workspaceKeys } from '@/lib/query/keys/workspace';
import { useScanProjects, useUpdateProject, useUpdateSettings } from './queries';

// What each write of the Projects page makes the dashboard read again (`invalidatedBy`): the folder
// saved, only the page and the alerts; a listing asked of the Runner, only the listing, polled
// until its answer lands; a project configured, what the Builder lists, the connectors in use and
// what the agents may work on.
describe('the writes of the workspace', () => {
  test('Given the folder saved, when the API took it, then the page and the alerts read it again, and nothing else', async () => {
    expect(await invalidatedBy(useUpdateSettings, { reposRoot: '/Users/you/projects' })).toEqual([
      'overview',
      'workspace',
      'scan',
    ]);
  });

  test('Given the folder asked of the Runner, when the API took the ask (202), then the listing alone is read again, nothing it would change: the Runner answers on its own, and the listing is read until it does', async () => {
    expect(await invalidatedBy(useScanProjects, undefined)).toEqual(['scan']);
  });

  test('Given the folder asked of the Runner, when the API took the ask, then the listing alone is read again: it says the answer is awaited, and is polled until it is not', async () => {
    server.use(http.post(apiUrl('/projects/scan'), () => new HttpResponse(null, { status: 202 })));
    const client = createQueryClient();
    client.setQueryData(workspaceKeys.scan, 'scan');
    client.setQueryData(workspaceKeys.projects, 'projects');
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);
    const { result } = renderHook(useScanProjects, { wrapper });

    await act(() => result.current.mutateAsync(undefined));

    expect(client.getQueryState(workspaceKeys.scan)?.isInvalidated).toBe(true);
    expect(client.getQueryState(workspaceKeys.projects)?.isInvalidated).toBe(false);
  });

  test('Given a project configured, when the API took it, then what the Builder lists, the connectors in use and what the agents may work on are read again', async () => {
    expect(
      await invalidatedBy(useUpdateProject, { id: 'project-checkout', body: { enabled: true } }),
    ).toEqual(['actors', 'projectTickets', 'overview', 'workspace', 'connectors', 'scan']);
  });
});
