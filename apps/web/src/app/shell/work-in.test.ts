import { describe, expect, test } from 'vitest';
import { meView } from '@/mocks/fixtures/members';
import { TEAMS_PATH } from '@/lib/pages/paths/teams';
import { HOME } from './nav';
import { tenantNameOf, workInPathOf } from './work-in';

// Work in, at the top of the sidebar's menu (D174): the same page opened in the other tenant when
// its kind has it, else its home; a tenant not the person's left to the frame's Page not found; an
// organization named by its name, their own as Personal.
const ADA = meView();
const NO_TEAM = meView({ teams: [] });

describe('Work in, at the top of the sidebar’s menu', () => {
  test('Given a page the other tenant has, when the person works in it, then the same page opens there', () => {
    expect(workInPathOf(ADA, 'tenant-ada', '/plans')).toBe('/t/tenant-ada/plans');
    expect(workInPathOf(ADA, 'org-acme', '/settings/connectors')).toBe(
      '/t/org-acme/settings/connectors',
    );
  });

  test('Given a page the other tenant’s kind has not, when the person works in it, then its home opens', () => {
    expect(workInPathOf(ADA, 'tenant-ada', TEAMS_PATH)).toBe(`/t/tenant-ada${HOME}`);
    expect(workInPathOf(NO_TEAM, 'org-acme', '/plans')).toBe(`/t/org-acme${TEAMS_PATH}`);
  });

  test('Given a tenant not the person’s, when it is asked for, then its home in the default tenant is not guessed: the URL names it, and the frame says not found', () => {
    expect(workInPathOf(ADA, 'org-other', '/plans')).toBe('/t/org-other/plans');
  });

  test('Given each tenant, when its name is said, then an organization by its name, their own as Personal (D174)', () => {
    expect(
      tenantNameOf(
        {
          id: 'org-acme',
          memberId: 'member-ada',
          kind: 'organization',
          name: 'Acme',
          role: 'admin',
        },
        'Personal',
      ),
    ).toBe('Acme');
    expect(
      tenantNameOf(
        {
          id: 'tenant-ada',
          memberId: 'member-ada-personal',
          kind: 'personal',
          name: null,
          role: null,
        },
        'Personal',
      ),
    ).toBe('Personal');
  });
});
