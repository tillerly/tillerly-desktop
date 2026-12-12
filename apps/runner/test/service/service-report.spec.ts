import { describe, expect, test } from 'vitest';
import type { ServiceState } from '../../src/service/service.interface';
import { ServiceReportUtils } from '../../src/service/utils/service-report.utils';

// What service status prints: whether lingering keeps the service running with nobody logged in,
// and a service of the Runner's former name still installed (D124), with what removes it.
//
// What service status prints on Linux: whether the service runs with nobody logged in.

const reports = new ServiceReportUtils();
const state = (lingering: boolean | null, former = false, installed = true): ServiceState => ({
  installed,
  enabled: true,
  running: true,
  file: '/home/bea/.config/systemd/user/tillerly-runner.service',
  logs: 'journalctl --user -u tillerly-runner.service',
  environment: { TILLERLY_DATA_DIR: '/home/bea/.tillerly', PATH: '/usr/bin' },
  lingering,
  former,
});
const lingeringLine = (lingering: boolean | null) =>
  reports.status(state(lingering), null).find((line) => line.startsWith('Lingering'));

describe('Lingering', () => {
  test('Given lingering on, when the status is printed, then it says the service runs with nobody logged in', () => {
    expect(lingeringLine(true)).toBe('Lingering   on: it runs with nobody logged in');
  });

  test('Given lingering off, when the status is printed, then it says it runs while the user is logged in, and how to keep it', () => {
    expect(lingeringLine(false)).toContain('loginctl enable-linger');
  });

  test('Given a system with no such thing (launchd), when the status is printed, then no line is said', () => {
    expect(lingeringLine(null)).toBeUndefined();
  });
});

describe("The service of the Runner's former name (D124)", () => {
  const formerLine = (lines: string[]) => lines.find((line) => line.includes('former name'));

  test('Given one still installed beside the service, when the status is printed, then it says so and what removes it', () => {
    expect(formerLine(reports.status(state(null, true), null))).toContain(
      'tillerly-runner service install or tillerly-runner service uninstall removes it',
    );
  });

  test('Given one still installed and no service, when the status is printed, then it says both', () => {
    const lines = reports.status(state(null, true, false), null);

    expect(lines[0]).toBe('Not installed. Install it with: tillerly-runner service install');
    expect(formerLine(lines)).toBeDefined();
  });

  test('Given none, when the status is printed, then nothing is said of it', () => {
    expect(formerLine(reports.status(state(null), null))).toBeUndefined();
  });
});
