import type { DesktopUpdate } from '@tillerly/runner/protocol/desktop/bridge/bridge.types';
import { describe, expect, test } from 'vitest';
import { ApiError, UpdateRequiredError } from '@/lib/http/client';
import { BANNER, bannerOf, READY_RESTARTS, REQUIRED_STEP, updateRequiredOf } from './update';

// What the dashboard says of Tillerly Desktop's update (D173), from its rules alone: the 426 found
// among the reads' and writes' failures, the banner by phase and hidden by Later until a newer
// version, and the screen of the 426 — Update now, Try again, the restart once it is ready.
//
// What the dashboard says of Tillerly Desktop's update.

const REQUIRED = new UpdateRequiredError(
  426,
  'Tillerly Desktop 0.5.1 is no longer supported: update it to 0.9.0 or newer',
  '0.5.1',
  '0.9.0',
);

const updateAt = (phase: DesktopUpdate['phase'], version: string | null): DesktopUpdate => ({
  phase,
  version,
  percent: null,
});

describe('The update of Tillerly Desktop, on the dashboard', () => {
  test('Given a 426 among other failures, when the gate reads the errors, then it finds it; with none, nothing', () => {
    const other = new ApiError(403, 'FORBIDDEN', 'Not yours');

    expect(updateRequiredOf([null, other, REQUIRED])).toBe(REQUIRED);
    expect(updateRequiredOf([null, other])).toBeNull();
  });

  test('Given each phase, when the banner is drawn, then it shows nothing while nothing is newer, and its actions otherwise', () => {
    expect(BANNER.none).toBeNull();
    expect(BANNER.available?.actions).toEqual(['download', 'later']);
    expect(BANNER.downloading?.actions).toEqual([]);
    expect(BANNER.ready?.actions).toEqual(['restart', 'later']);
    expect(BANNER.failed?.actions).toEqual(['retry', 'later']);
  });

  test('Given Later on 0.9.1, when 0.9.1 is told again, then the banner stays hidden; told 0.9.2, it shows again', () => {
    expect(bannerOf(updateAt('available', '0.9.1'), '0.9.1')).toBeNull();
    expect(bannerOf(updateAt('available', '0.9.2'), '0.9.1')).toBe(BANNER.available);
  });

  test('Given the screen of the 426, when the update moves, then Update now downloads, Try again after a failure, and the application restarts once it is ready', () => {
    expect(REQUIRED_STEP.none.action).toBe('download');
    expect(REQUIRED_STEP.downloading).toEqual({ line: 'downloading', action: null });
    expect(REQUIRED_STEP.failed).toEqual({ line: 'failed', action: 'retry' });
    expect(Object.entries(READY_RESTARTS).filter(([, restarts]) => restarts)).toEqual([
      ['ready', true],
    ]);
  });
});
