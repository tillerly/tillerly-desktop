import { describe, expect, test } from 'vitest';
import { leavesForm } from './use-leave-guard';

// `leavesForm`, whether a navigation leaves a form with changes: another record or another page
// does, the same path does not.
describe('leavesForm', () => {
  test('Given another record or another page, when the member goes there, then it leaves the form; the same path does not', () => {
    const here = { pathname: '/settings/projects/project-checkout' };

    expect(leavesForm(here, { pathname: '/settings/projects/project-worker' })).toBe(true);
    expect(leavesForm(here, { pathname: '/settings/connectors' })).toBe(true);
    expect(leavesForm(here, { pathname: '/settings/projects/project-checkout' })).toBe(false);
  });
});
