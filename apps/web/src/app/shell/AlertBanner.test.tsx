import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { myRunnerView } from '@/mocks/fixtures/runner';
import { apiUrl, get } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderPage, pageInTenant } from '@/test/render';
import { AlertBanner } from './AlertBanner';
import type { Alert } from '@tillerly/contracts/overview/overview.types';

// The alerts banner: one row's place kept while the alerts are first read; only the urgent alert
// shown, with its Fix it link, on any page, the home included.
const ALERTS: Alert[] = [
  {
    level: 'error',
    title: 'The Jira token expired',
    message: 'The token of Jira expired on 28 Sep: store a new one on the Connectors page.',
    link: '/settings/connectors',
    action: null,
  },
  {
    level: 'info',
    title: 'No project enabled',
    message: 'Choose the repositories the agents work on',
    link: '/settings/projects',
    action: null,
  },
];

describe('AlertBanner', () => {
  test('Given the alerts not read yet, when a page shows, then one alert row keeps its place, then gives it to the alerts read', async () => {
    server.use(get('/alerts', ALERTS));

    const { container } = renderPage(<AlertBanner />, { route: '/work' });

    expect(container.querySelector('[aria-hidden="true"] [data-slot="skeleton"]')).not.toBeNull();
    expect(await screen.findByText('The Jira token expired')).toBeTruthy();
    expect(container.querySelector('[data-slot="skeleton"]')).toBeNull();
  });

  test('Given an urgent and an informational alert, when a page shows, then only the urgent one is there, with its fix', async () => {
    // given
    server.use(get('/alerts', ALERTS));

    // when
    renderPage(<AlertBanner />, { route: '/work' });

    // then
    expect(await screen.findByText('The Jira token expired')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Fix it' }).getAttribute('href')).toBe(
      pageInTenant('/settings/connectors'),
    );
    expect(screen.queryByText('No project enabled')).toBeNull();
  });

  test('Given a connector’s alert, when its own panel is the page shown, then the alert says itself with no Fix it, which would lead nowhere; from another connector’s, it leads there', async () => {
    server.use(
      get('/alerts', [
        {
          level: 'error',
          title: 'GitHub credential refused',
          message: 'GitHub refused the token (401): it is wrong, expired or revoked',
          link: '/settings/connectors/conn-github',
          action: null,
        },
      ]),
    );

    const own = renderPage(<AlertBanner />, { route: '/settings/connectors/conn-github' });

    expect(await screen.findByText('GitHub credential refused')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Fix it' })).toBeNull();
    own.unmount();

    renderPage(<AlertBanner />, { route: '/settings/connectors/conn-jira' });

    expect(await screen.findByText('GitHub credential refused')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Fix it' }).getAttribute('href')).toBe(
      pageInTenant('/settings/connectors/conn-github'),
    );
  });

  test('Given urgent alerts, when the home opens, then the banner is there too: no page lists them instead', async () => {
    server.use(get('/alerts', ALERTS));

    renderPage(<AlertBanner />, { route: '/' });

    expect(await screen.findByText('The Jira token expired')).toBeTruthy();
  });

  test('Given sessions the person’s pause holds, when a page shows, then their alert offers Resume in place of a page to fix it; pressed, it resumes, and the alert goes once read again', async () => {
    const user = userEvent.setup();
    const sent: unknown[] = [];
    let alerts: Alert[] = [
      {
        level: 'warning',
        title: 'Your machine is paused',
        message: '2 sessions wait until you resume it',
        link: '/settings/runner',
        action: 'resume',
      },
    ];
    server.use(
      http.get(apiUrl('/alerts'), () => HttpResponse.json(alerts)),
      http.put(apiUrl('/me/pause'), async ({ request }) => {
        sent.push(await request.json());
        alerts = [];
        return HttpResponse.json(myRunnerView());
      }),
    );
    renderPage(<AlertBanner />, { route: '/builder' });

    expect((await screen.findByRole('alert')).textContent).toContain('2 sessions wait');
    expect(screen.queryByRole('link', { name: 'Fix it' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Resume' }));

    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(sent).toEqual([{ sessions: 'start' }]);
  });
});
