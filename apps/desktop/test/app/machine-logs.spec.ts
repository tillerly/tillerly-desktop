import { describe, expect, test } from 'vitest';
import { MachineLogsUtils } from '../../src/app/utils/machine-logs.utils';
import { LAUNCHD_LOGS, SYSTEMD_LOGS } from './app-fixtures';

// The logs of what runs the sessions as the service's report names them: launchd's a file, by its
// absolute path; systemd's journal a command. Each read as the kind it is, none as the other, none before
// the service has any; and what the system said when it did not open the file.
const logs = new MachineLogsUtils();

describe('MachineLogsUtils', () => {
  test('Given an absolute path, then it is a file; given a command, a command', () => {
    expect(logs.kindOf(LAUNCHD_LOGS)).toBe('file');
    expect(logs.kindOf(SYSTEMD_LOGS)).toBe('command');
  });

  test('Given the logs of a kind, when that kind is asked, then they are; when the other is, or no logs are there yet, none', () => {
    expect(logs.ofKind(LAUNCHD_LOGS, 'file')).toBe(LAUNCHD_LOGS);
    expect(logs.ofKind(LAUNCHD_LOGS, 'command')).toBeNull();
    expect(logs.ofKind(SYSTEMD_LOGS, 'command')).toBe(SYSTEMD_LOGS);
    expect(logs.ofKind(SYSTEMD_LOGS, 'file')).toBeNull();
    expect(logs.ofKind(null, 'file')).toBeNull();
    expect(logs.ofKind(null, 'command')).toBeNull();
  });

  test('Given what the system answered to opening the file, then an empty answer is no failure, any other what it said', () => {
    expect(logs.notOpenedOf('')).toBeNull();
    expect(logs.notOpenedOf('Failed to open path')).toBe('Failed to open path');
  });
});
