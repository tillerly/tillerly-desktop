import { describe, expect, test } from 'vitest';
import {
  diskRefusalOf,
  freeBytesAt,
  GIGABYTE,
  MIN_FREE_BYTES,
  SKIP_DISK_CHECK,
  SKIP_VALUE,
} from '../../../../scripts/disk-space.mjs';

// The free space db:up asks before Docker (scripts/disk-space.mjs): below
// MIN_FREE_BYTES a start of dev, verify or e2e is refused, unless the person says to go ahead.

// The environments a start meets, by what they say of the check.
type StartEnvironment = 'none' | 'skipped' | 'notTheValue';

const ENVIRONMENTS: Record<StartEnvironment, Readonly<Record<string, string | undefined>>> = {
  none: {},
  skipped: { [SKIP_DISK_CHECK]: SKIP_VALUE },
  notTheValue: { [SKIP_DISK_CHECK]: 'true' },
};

const NEARLY_FULL = 1.7 * GIGABYTE;

describe('The free space a start needs', () => {
  test('Given 1.7 GB free, when a start asks, then it is refused, saying what is free, what is needed and how to go ahead', () => {
    const refusal = diskRefusalOf(NEARLY_FULL, ENVIRONMENTS.none);

    expect(refusal).toContain('Only 1.7 GB free');
    expect(refusal).toContain('5.0 GB are needed');
    expect(refusal).toContain('.claude/worktrees/');
    expect(refusal).toContain('e2e/.stack/');
    expect(refusal).toContain('docker system df');
    expect(refusal).toContain(`${SKIP_DISK_CHECK}=${SKIP_VALUE}`);
  });

  test('Given one byte under the threshold, when a start asks, then it is refused', () => {
    expect(diskRefusalOf(MIN_FREE_BYTES - 1, ENVIRONMENTS.none)).not.toBeNull();
  });

  test('Given exactly the threshold free, or more, when a start asks, then it goes on', () => {
    expect(diskRefusalOf(MIN_FREE_BYTES, ENVIRONMENTS.none)).toBeNull();
    expect(diskRefusalOf(MIN_FREE_BYTES * 4, ENVIRONMENTS.none)).toBeNull();
  });

  test('Given 1.7 GB free and the person going ahead, when a start asks, then it goes on', () => {
    expect(diskRefusalOf(NEARLY_FULL, ENVIRONMENTS.skipped)).toBeNull();
  });

  test('Given the variable set to another value than its own, when a start asks, then it is still refused', () => {
    expect(diskRefusalOf(NEARLY_FULL, ENVIRONMENTS.notTheValue)).not.toBeNull();
  });

  test('Given the repository, when its disk is measured, then a whole number of bytes is free', () => {
    const free = freeBytesAt(process.cwd());

    expect(Number.isInteger(free)).toBe(true);
    expect(free).toBeGreaterThan(0);
  });
});
