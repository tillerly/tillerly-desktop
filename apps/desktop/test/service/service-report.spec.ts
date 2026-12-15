import { describe, expect, test } from 'vitest';
import type { ServiceState } from '../../src/service/service.interface';
import { ServiceReportUtils } from '../../src/service/utils/service-report.utils';

// What a command of the service says once it did it, on Linux: whether lingering keeps the service
// running with nobody logged in; and a service of the Runner's former name still installed (D124),
// with what removes it.

const reports = new ServiceReportUtils();
const state = (lingering: boolean | null, former = false): ServiceState => ({
  installed: true,
  enabled: true,
  running: true,
  file: '/home/bea/.config/systemd/user/tillerly-runner.service',
  logs: 'journalctl --user -u tillerly-runner.service',
  environment: { TILLERLY_DATA_DIR: '/home/bea/.tillerly', PATH: '/usr/bin' },
  lingering,
  former,
});
const lingeringLine = (lingering: boolean | null) =>
  reports.started(state(lingering), null).find((line) => line.startsWith('Lingering'));

describe('Lingering', () => {
  test('Given lingering on, when a command says what it did, then it says the service runs with nobody logged in', () => {
    expect(lingeringLine(true)).toBe('Lingering   on: it runs with nobody logged in');
  });

  test('Given lingering off, when a command says what it did, then it says it runs while the user is logged in, and how to keep it', () => {
    expect(lingeringLine(false)).toContain('loginctl enable-linger');
  });

  test('Given a system with no such thing (launchd), when a command says what it did, then no line is said', () => {
    expect(lingeringLine(null)).toBeUndefined();
  });
});

describe("The service of the Runner's former name (D124)", () => {
  const formerLine = (lines: string[]) => lines.find((line) => line.includes('former name'));

  test('Given one still installed beside the service, when a command says what it did, then it says so and that installing the service removes it', () => {
    expect(formerLine(reports.restarted(state(null, true), null))).toContain(
      'installing the service removes it',
    );
  });

  test('Given none, when a command says what it did, then nothing is said of it', () => {
    expect(formerLine(reports.restarted(state(null), null))).toBeUndefined();
  });
});
