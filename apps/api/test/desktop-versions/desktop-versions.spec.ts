import { describe, expect, test } from 'vitest';
import type { DesktopRelease } from '../../src/desktop-versions/desktop-versions.interface';
import { DesktopVersionsUtils } from '../../src/desktop-versions/utils/desktop-versions.utils';

// The versions of Tillerly Desktop the API supports: a version stays supported ninety days after a
// newer one is released; the minimum is the oldest still supported.

const versions = new DesktopVersionsUtils();

// 0.6.0 released on 1 March, 0.7.0 on 1 May, 0.8.0 on 1 August (out of order, as a row may be added).
const RELEASES: readonly DesktopRelease[] = [
  { version: '0.7.0', releasedAt: '2027-05-01T00:00:00.000Z' },
  { version: '0.6.0', releasedAt: '2027-03-01T00:00:00.000Z' },
  { version: '0.8.0', releasedAt: '2027-08-01T00:00:00.000Z' },
];

const dayAfter = (iso: string, days: number): Date =>
  new Date(Date.parse(iso) + days * 24 * 60 * 60 * 1000);

describe('The minimum version of Tillerly Desktop', () => {
  test('Given no version released, when the minimum is asked, then there is none: every version is supported', () => {
    expect(versions.minimumOf([], new Date('2027-01-01T00:00:00.000Z'))).toBeNull();
  });

  test('Given 0.7.0 released 89 days ago, when the minimum is asked, then 0.6.0 is still supported', () => {
    expect(versions.minimumOf(RELEASES, dayAfter('2027-05-01T00:00:00.000Z', 89))).toBe('0.6.0');
  });

  test('Given 0.7.0 released 90 days ago, when the minimum is asked, then 0.6.0 is no longer supported: the minimum is 0.7.0', () => {
    expect(versions.minimumOf(RELEASES, dayAfter('2027-05-01T00:00:00.000Z', 90))).toBe('0.7.0');
  });

  test('Given 0.8.0 released 91 days ago, when the minimum is asked, then it is the last version', () => {
    expect(versions.minimumOf(RELEASES, dayAfter('2027-08-01T00:00:00.000Z', 91))).toBe('0.8.0');
  });

  test('Given versions of two digits, when they are compared, then by their numbers, not as text', () => {
    expect(versions.compare('0.10.0', '0.9.3')).toBeGreaterThan(0);
    expect(versions.isUnder('0.9.3', '0.10.0')).toBe(true);
    expect(versions.isUnder('0.10.0-beta.1', '0.10.0')).toBe(false);
    expect(versions.isUnder('1.0.0', null)).toBe(false);
  });

  test('Given a Tillerly-Client header, when its version is read, then it is the version after desktop/, and none for another shape', () => {
    expect(versions.versionOf('desktop/0.6.2')).toBe('0.6.2');
    expect(versions.versionOf('Mozilla/5.0')).toBeNull();
    expect(versions.versionOf(undefined)).toBeNull();
  });
});
