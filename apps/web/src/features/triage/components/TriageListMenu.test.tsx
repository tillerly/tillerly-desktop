import type { Page as ApiPage } from '@tillerly/contracts/common/common.types';
import type { TriageRunView } from '@tillerly/contracts/runs/views/views.types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { triagePath } from '@/lib/pages/paths/triage';
import { ADA } from '@/mocks/fixtures/members';
import { projectView } from '@/mocks/fixtures/workspace';
import { apiUrl, get } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { openListMenu } from '@/test/list-menu';
import { pageInTenant } from '@/test/render';
import { TriageListMenu } from './TriageListMenu';

// Triage's list in a menu, the sidebar collapsed to its icons (D218): the triages run, each a link
// that shows it; its own empty and error sentences; New triage opening its dialog, which stays once
// the menu closes.

const triageRun = (id: string, projectName: string): TriageRunView => ({
  id,
  owner: ADA,
  projectId: 'project-checkout',
  projectName,
  trigger: 'schedule',
  status: 'succeeded',
  blockedReason: null,
  queuedAt: '2026-10-06T08:00:00.000Z',
  startedAt: '2026-10-06T08:00:05.000Z',
  finishedAt: '2026-10-06T08:06:05.000Z',
  durationMs: 360_000,
  costUsd: 0.41,
  bugs: ['PAYX-1998'],
});

const pageOf = (items: TriageRunView[]): ApiPage<TriageRunView> => ({ items, next: null });

const openMenu = () =>
  openListMenu({ menu: <TriageListMenu />, trigger: 'Triage list', route: '/triage' });

describe('TriageListMenu', () => {
  test('Given two triages run, when the menu opens, then it lists them newest first, each a link to its page, then New triage; New triage opens its dialog, which stays as the menu closes', async () => {
    const user = userEvent.setup();
    server.use(
      get('/projects', [projectView({ id: 'project-checkout', name: 'acme-checkout' })]),
      get(
        '/triages',
        pageOf([triageRun('run-2', 'acme-checkout'), triageRun('run-1', 'acme-payments')]),
      ),
    );
    const menu = await openMenu();

    const rows = await within(menu).findAllByRole('menuitem');
    expect(rows.map((row) => row.getAttribute('href'))).toEqual([
      pageInTenant(triagePath('run-2')),
      pageInTenant(triagePath('run-1')),
      null,
    ]);
    expect(rows[0]?.textContent).toContain('acme-checkout');
    await user.click(within(menu).getByRole('menuitem', { name: 'New triage' }));

    expect(await screen.findByRole('dialog', { name: 'New triage' })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });

  test('Given no triage yet, when the menu opens, then it says so in the list’s words, New triage still offered', async () => {
    server.use(get('/projects', []), get('/triages', pageOf([])));
    const menu = await openMenu();

    expect(await within(menu).findByText('No triage yet: start one with New triage.')).toBeTruthy();
    expect(within(menu).getByRole('menuitem', { name: 'New triage' })).toBeTruthy();
  });

  test('Given the triages that cannot be read, when the menu opens, then it says why, New triage still offered', async () => {
    server.use(
      get('/projects', []),
      http.get(apiUrl('/triages'), () =>
        HttpResponse.json({ code: 'INTERNAL', message: 'Internal error' }, { status: 500 }),
      ),
    );
    const menu = await openMenu();

    expect(await within(menu).findByRole('alert')).toBeTruthy();
    expect(within(menu).getByRole('menuitem', { name: 'New triage' })).toBeTruthy();
  });
});
