import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { get } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { myRunnerView } from '@/mocks/fixtures/runner';
import { projectView } from '@/mocks/fixtures/workspace';
import { renderPage, pageInTenant } from '@/test/render';
import { FirstStartChecklist } from './FirstStartChecklist';
import { harnessView } from './settings-fixtures';

// The checklist of the first start, on Settings: its label and how many steps are done, a step done
// with no link, each step to do opening its section (Open This machine, Open Harness, Open Projects); its
// place kept while its facts load — its label and a row a step —, so the section under it does not
// move; no checklist once all is done.
const SETTINGS = { reposRoot: '/Users/you/projects', projectsSource: 'folder' };

describe('FirstStartChecklist', () => {
  test('Given no Runner, no harness and no project with its tickets, when Settings opens, then the checklist says how many steps are done, and each step to do opens its section of Settings', async () => {
    server.use(
      get('/runners/mine', myRunnerView(null)),
      get('/harnesses', []),
      get('/workspace', SETTINGS),
      get('/projects', [
        projectView({ connectors: { tickets: null, documentation: null, logs: null } }),
      ]),
    );

    renderPage(<FirstStartChecklist />);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Before the agents can work' }),
    ).toBeTruthy();
    expect(screen.getByText('1 of 4 done')).toBeTruthy();
    expect(screen.getByText('Where your repositories come from is set')).toBeTruthy();
    const rowOf = (words: string) =>
      within(screen.getByText(words).closest('li') as HTMLElement).getByRole('link');
    expect(rowOf('Set up your machine').getAttribute('href')).toBe(
      pageInTenant('/settings/runner'),
    );
    expect(rowOf('Set up your machine').textContent).toBe('Open This machine');
    expect(rowOf('Choose the harness and its model').getAttribute('href')).toBe(
      pageInTenant('/settings/harness'),
    );
    expect(rowOf('Choose the harness and its model').textContent).toBe('Open Harness');
    expect(rowOf('Enable a project and choose where its tickets are').getAttribute('href')).toBe(
      pageInTenant('/settings/projects'),
    );
    expect(
      within(
        screen.getByText('Where your repositories come from is set').closest('li') as HTMLElement,
      ).queryByRole('link'),
    ).toBeNull();
  });

  test('Given its facts still loading, when Settings opens, then the checklist keeps its place — its label and a row a step — so the section under it does not move when they arrive', () => {
    server.use(
      get('/runners/mine', myRunnerView(null)),
      get('/harnesses', []),
      get('/workspace', SETTINGS),
      get('/projects', []),
    );

    const { container } = renderPage(<FirstStartChecklist />);

    const place = container.querySelector('[aria-hidden="true"]');
    expect(place?.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(5);
  });

  test('Given everything set up, when Settings opens, then there is no checklist', async () => {
    server.use(
      get('/runners/mine', myRunnerView()),
      get('/harnesses', [harnessView()]),
      get('/workspace', SETTINGS),
      get('/projects', [projectView()]),
    );

    const { client } = renderPage(<FirstStartChecklist />);

    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.queryByText('Before the agents can work')).toBeNull();
  });
});
