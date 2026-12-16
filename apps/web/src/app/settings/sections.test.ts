import { describe, expect, test } from 'vitest';
import type { Access } from '@/features/members';
import {
  firstSectionOf,
  openSectionsOf,
  SETTINGS_SECTIONS,
  SETTINGS_SECTIONS_OF,
  settingsGroupsOf,
} from './sections';

// The sections of Settings from `PAGES`: in their order, the teams alone for a member of no team
// (D51); grouped as the member's own, then the organization's, a person's own tenant's settings
// named Personal settings; of the phase 2 (D185), the person of a machine (`local` alone) given
// their own sections all but the teams, and an organization's member without `online` neither the
// teams nor the organization's settings.
describe('the sections of Settings', () => {
  test('Given the pages of the dashboard, when Settings links its sections, then they are Projects, Connectors, This machine, Worktrees, the harness and the teams, in that order — the Policies in the sidebar since D156', () => {
    expect(SETTINGS_SECTIONS.map((section) => [section.to, section.label])).toEqual([
      ['/settings/projects', 'settings.projects'],
      ['/settings/connectors', 'settings.connectors'],
      ['/settings/runner', 'settings.runner'],
      ['/settings/worktrees', 'settings.worktrees'],
      ['/settings/harness', 'settings.harness'],
      ['/settings/teams', 'settings.teams'],
      ['/settings/organization', 'settings.organization'],
    ]);
  });

  test('Given a member of no team, when Settings opens, then it offers the teams only and opens on them (D51)', () => {
    expect(SETTINGS_SECTIONS_OF.organization.map((section) => section.to)).toEqual([
      '/settings/teams',
    ]);
    expect([firstSectionOf('team'), firstSectionOf('organization')]).toEqual([
      '/settings/projects',
      '/settings/teams',
    ]);
  });
});

describe('settingsGroupsOf', () => {
  test("Given a member of a team, when the sidebar lists Settings, then the member's own sections, then the organization's; a member of no team, only the organization's teams", () => {
    const paths = (access: Access) =>
      settingsGroupsOf(access, ['online']).map(({ group, sections }) => [
        group,
        sections.map((section) => section.to),
      ]);

    expect(paths('team')).toEqual([
      [
        'you',
        [
          '/settings/projects',
          '/settings/connectors',
          '/settings/runner',
          '/settings/worktrees',
          '/settings/harness',
        ],
      ],
      ['organization', ['/settings/teams', '/settings/organization']],
    ]);
    expect(paths('organization')).toEqual([['organization', ['/settings/teams']]]);
    expect(paths('none')).toEqual([]);
  });

  test("Given a person's own tenant, when Settings names its sections, then the organization's settings read Personal settings, and an organization's keep their words", () => {
    const labelOfSettings = (access: Access) =>
      SETTINGS_SECTIONS_OF[access].find((section) => section.to === '/settings/organization')
        ?.label;

    expect(labelOfSettings('personal')).toBe('settings.personal');
    expect(labelOfSettings('team')).toBe('settings.organization');
  });
});

describe('the sections of the phase 2 (D185)', () => {
  test("Given a person of this machine, holding `local` alone, when Settings lists its sections, then their own tenant's are all there but the teams, their own settings included", () => {
    expect(
      settingsGroupsOf('personal', ['local']).flatMap(({ sections }) =>
        sections.map((section) => section.to),
      ),
    ).toEqual([
      '/settings/projects',
      '/settings/connectors',
      '/settings/runner',
      '/settings/worktrees',
      '/settings/harness',
      '/settings/organization',
    ]);
  });

  test('Given an organization’s member without `online`, when Settings lists its sections, then neither the teams nor the organization’s settings are offered', () => {
    expect(openSectionsOf('team', ['local']).map((section) => section.to)).not.toEqual(
      expect.arrayContaining(['/settings/teams']),
    );
    expect(openSectionsOf('team', []).map((section) => section.to)).toEqual([
      '/settings/projects',
      '/settings/connectors',
      '/settings/runner',
      '/settings/worktrees',
      '/settings/harness',
    ]);
    expect(openSectionsOf('team', ['online']).map((section) => section.to)).toContain(
      '/settings/teams',
    );
  });
});
