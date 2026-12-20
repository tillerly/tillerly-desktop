import { describe, expect, test } from 'vitest';
import { i18n } from '@/lib/i18n/i18n';
import { canChange, isShown, NOTIFICATIONS_HINT } from './notifications';

// What a notification's box says on Settings › This machine (D161, D206): shown unless muted, and nothing
// while the control plane answered no read.

const READ = { muted: ['session_failed' as const], problem: null };
const NOT_READ = { muted: null, problem: 'unreachable' as const };

describe('a notification of the person’s machines', () => {
  test('Given the mutes read, then a kind muted is not shown, another is, and both can be changed', () => {
    expect(isShown(READ, 'session_failed')).toBe(false);
    expect(isShown(READ, 'build_failed')).toBe(true);
    expect(canChange(READ)).toBe(true);
  });

  test('Given the mutes not read, then no box is checked, and none can be changed', () => {
    expect(isShown(NOT_READ, 'build_failed')).toBe(false);
    expect(canChange(NOT_READ)).toBe(false);
  });

  test('Given the tenant shown, then the row speaks of the person’s machines in an organization, of this machine on their own', () => {
    expect(i18n.t(`machine:${NOTIFICATIONS_HINT.organization}`)).toBe(
      'What your machines tell you. The same on each of them.',
    );
    expect(i18n.t(`machine:${NOTIFICATIONS_HINT.personal}`)).toBe('What this machine tells you.');
  });
});
