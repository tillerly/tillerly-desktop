import { describe, expect, test } from 'vitest';
import { isActive, NAV, NAV_OF, REACHES } from './nav';

// The sidebar's navigation: its entries in their order (D138, D149, D156); an entry lit on its page
// and below it, never on a page whose path only starts the same, Settings on each of its sections;
// what each access is offered and reaches (D51). The control panel's header and its marked entry
// are the control panel's tests.
describe('NAV', () => {
  test('Given the sidebar, when it is drawn, then it holds Work, the Builder, the Plans, the Triage, Outcomes, Policies, Prompts and Settings, in that order (D138, D149, D156)', () => {
    expect(NAV.map((item) => item.to)).toEqual([
      '/work',
      '/builder',
      '/plans',
      '/triage',
      '/outcomes',
      '/policies',
      '/prompts',
      '/settings',
    ]);
  });
});

describe('isActive', () => {
  test('Given an entry, when its page or one below it shows, then it is active, and not on a page whose path only starts the same', () => {
    expect(isActive('/plans', '/plans')).toBe(true);
    expect(isActive('/plans/plan-refunds', '/plans')).toBe(true);
    expect(isActive('/plansx', '/plans')).toBe(false);
  });

  test('Given Settings, when one of its sections shows, then Settings is active', () => {
    expect(isActive('/settings/connectors', '/settings')).toBe(true);
    expect(isActive('/work', '/settings')).toBe(false);
  });
});

describe('What each access reaches (D51)', () => {
  test('Given a member of a team, one of no team and a person of no organization, when the sidebar and the pages are drawn, then the first has everything, the second only the teams, the third nothing', () => {
    expect(NAV_OF.team).toBe(NAV);
    expect(NAV_OF.organization.map((item) => [item.to, item.label])).toEqual([
      ['/settings/teams', 'nav.settings'],
    ]);
    expect(NAV_OF.none).toEqual([]);
    expect(['/work', '/settings/teams', '/settings/harness'].map(REACHES.team)).toEqual([
      true,
      true,
      true,
    ]);
    expect(['/work', '/settings/teams', '/settings/harness'].map(REACHES.organization)).toEqual([
      false,
      true,
      false,
    ]);
    expect(REACHES.none('/settings/teams')).toBe(false);
  });
});
