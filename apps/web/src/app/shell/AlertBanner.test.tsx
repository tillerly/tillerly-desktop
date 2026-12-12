import { screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { get } from '@/mocks/handlers';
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
  },
  {
    level: 'info',
    title: 'No project enabled',
    message: 'Choose the repositories the agents work on',
    link: '/settings/projects',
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

  test('Given urgent alerts, when the home opens, then the banner is there too: no page lists them instead', async () => {
    server.use(get('/alerts', ALERTS));

    renderPage(<AlertBanner />, { route: '/' });

    expect(await screen.findByText('The Jira token expired')).toBeTruthy();
  });
});
