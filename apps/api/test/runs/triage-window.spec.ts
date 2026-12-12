import { describe, expect, test } from 'vitest';
import { TriageWindowUtils } from '../../src/runs/planning/utils/triage-window.utils';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';

// `TriageWindowUtils.of`, the errors a triage reads: 24 hours the first time, from the last
// successful start, capped at 24 hours — or at its member's 4 or 48 —, one hour at least.
const windows = new TriageWindowUtils(new DateFormatUtils());
const now = new Date('2026-10-05T12:00:00Z');

describe('TriageWindowUtils.of: the errors a triage reads', () => {
  test('Given a project never triaged, when its window is read, then it covers the last 24 hours', () => {
    expect(windows.of({ lastStart: null, maxHours: 24, now })).toBe(
      'from 2026-10-04 12:00 UTC to now (24 hours)',
    );
  });

  test('Given a successful triage that started 3 hours ago, when the window is read, then it starts there: no gap, nothing read twice', () => {
    expect(windows.of({ lastStart: new Date('2026-10-05T09:00:00Z'), maxHours: 24, now })).toBe(
      'from 2026-10-05 09:00 UTC to now (3 hours)',
    );
  });

  test('Given the last successful triage three days ago, when the window is read, then it is capped at 24 hours', () => {
    expect(windows.of({ lastStart: new Date('2026-10-02T12:00:00Z'), maxHours: 24, now })).toBe(
      'from 2026-10-04 12:00 UTC to now (24 hours)',
    );
  });

  test('Given the member’s window of 4 or 48 hours and a last triage two days ago, when the window is read, then it reads back that far, at most', () => {
    const twoDaysAgo = new Date('2026-10-03T12:00:00Z');
    expect(windows.of({ lastStart: twoDaysAgo, maxHours: 4, now })).toBe(
      'from 2026-10-05 08:00 UTC to now (4 hours)',
    );
    expect(windows.of({ lastStart: twoDaysAgo, maxHours: 48, now })).toBe(
      'from 2026-10-03 12:00 UTC to now (48 hours)',
    );
  });

  test('Given a triage a few minutes ago, when the window is read, then it says one hour, not none', () => {
    expect(windows.of({ lastStart: new Date('2026-10-05T11:50:00Z'), maxHours: 24, now })).toBe(
      'from 2026-10-05 11:50 UTC to now (1 hour)',
    );
  });
});
