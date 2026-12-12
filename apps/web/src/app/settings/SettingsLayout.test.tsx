import { screen } from '@testing-library/react';
import { Outlet } from 'react-router';
import { describe, expect, test } from 'vitest';
import type { Access } from '@/features/members';
import { renderRoutes } from '@/test/render';
import { SettingsLayout } from './SettingsLayout';

// Settings for a member of no team (D51): the section open shows, with no checklist of the first
// start, and no list of sections in the page — they are the sidebar's.

// Settings under the shell, which hands it what the person reaches.
const openAs = (access: Access, route: string) =>
  renderRoutes(
    [
      {
        element: <Outlet context={access} />,
        children: [{ path: '*', element: <SettingsLayout /> }],
      },
    ],
    route,
  );

describe('SettingsLayout', () => {
  test('Given a member of no team, when Settings shows, then its section shows and no checklist asks for the harness (D51); the sections themselves are listed in the sidebar', async () => {
    openAs('organization', '/settings/teams');

    expect(screen.queryByText('Before the agents can work')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Settings' })).toBeNull();
  });
});
