import { describe, expect, test } from 'vitest';
import { BuilderListMenu } from '@/features/builder';
import { AgentListMenu } from '@/features/delivery';
import { PlansListMenu } from '@/features/plans';
import { PromptsListMenu } from '@/features/prompts';
import { RunsListMenu } from '@/features/runs';
import { TriageListMenu } from '@/features/triage';
import { SettingsListMenu } from '../settings/SettingsListMenu';
import { listMenuOf } from './list-menus';

// The sidebar collapsed to its icons (D218): the entry lit opens its list in a menu when the open
// sidebar shows one; every other entry, the same entry open, and the Builder's on Start Workflow,
// whose filters stay out, go to their page. On a session's page the entry its work belongs to opens
// the sessions beside it.

// The page open, lighting its own entry.
const on = (pathname: string) => ({ pathname, lit: pathname });

describe('listMenuOf', () => {
  test.each([
    ['/work', '/work', AgentListMenu],
    ['/builder', '/builder/ticket-1', BuilderListMenu],
    ['/plans', '/plans/plan-1', PlansListMenu],
    ['/triage', '/triage', TriageListMenu],
    ['/prompts', '/prompts/resolver', PromptsListMenu],
    ['/settings', '/settings/connectors', SettingsListMenu],
    ['/settings/teams', '/settings/teams', SettingsListMenu],
  ])(
    'Given the entry %s on %s and the sidebar collapsed, when it is drawn, then it opens its list’s menu',
    (to, pathname, menu) => {
      expect(listMenuOf(to, on(pathname), true)).toBe(menu);
    },
  );

  test.each([
    ['another page open', '/work', '/settings/connectors', true],
    ['the sidebar open', '/settings', '/settings/connectors', false],
    ['Start Workflow, whose filters stay out', '/builder', '/builder/start', true],
    ['a page with no list', '/outcomes', '/outcomes', true],
  ])(
    'Given %s, when the entry is drawn, then it goes to its page',
    (_case, to, pathname, collapsed) => {
      expect(listMenuOf(to, on(pathname), collapsed)).toBeNull();
    },
  );

  test.each(['/plans', '/builder', '/triage'])(
    'Given a session’s page whose work is on %s and the sidebar collapsed, when the entries are drawn, then that one opens the sessions beside it, and the others go to their page',
    (lit) => {
      const place = { pathname: '/runs/run-1', lit };

      expect(listMenuOf(lit, place, true)).toBe(RunsListMenu);
      expect(listMenuOf('/work', place, true)).toBeNull();
      expect(listMenuOf(lit, place, false)).toBeNull();
    },
  );

  test('Given a session’s page of no plan, Builder ticket nor triage, lighting Work, when it is drawn, then Work goes to its page: the session has no list', () => {
    expect(listMenuOf('/work', { pathname: '/runs/run-1', lit: '/work' }, true)).toBeNull();
  });
});
