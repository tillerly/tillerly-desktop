import { describe, expect, test } from 'vitest';
import { desktopMachineSchema } from '../../src/bridge/bridge.validators';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { DesktopMachineUtils } from '../../src/app/machine/utils/desktop-machine.utils';
import { MachineLogsUtils } from '../../src/app/utils/machine-logs.utils';
import { AppViewUtils } from '../../src/app/utils/app-view.utils';
import { AppWordsUtils } from '../../src/app/utils/app-words.utils';
import {
  ASKED,
  factsOf,
  IDENTITY,
  reportOf,
  SECOND_ASKED,
  statusOf,
  SYSTEMD_LOGS,
} from './app-fixtures';
import type { FactsOptions } from './app-fixtures';

// The machine as the dashboard's page is told it (D206): the application's view in facts, the actions the
// page may ask, nothing of a pairing with this machine's own API, and the contract of the bridge held.
const optional = new OptionalUtils();
const views = new AppViewUtils(new AppWordsUtils(optional), optional);
const machines = new DesktopMachineUtils(optional, new MachineLogsUtils());
const machineOf = (options: FactsOptions) =>
  machines.machineOf(
    views.viewOf(factsOf(options), IDENTITY),
    {
      harnessPaths: { claude: '/opt/bin/claude' },
      caches: ['/Users/bea/.cargo'],
      noRead: [],
      variables: ['HTTPS_PROXY'],
      linkAllow: [],
    },
    '0.4.0',
  );

describe('the machine told to its page (D206)', () => {
  test('Given a machine online, then what it is told is the bridge’s contract: the variables by name, the settings with no variable twice', () => {
    const machine = machineOf({ here: true });

    expect(desktopMachineSchema.parse(machine)).toStrictEqual(machine);
    expect(machine).toMatchObject({
      phase: 'online',
      why: null,
      version: '0.4.0',
      sessions: 0,
      variables: ['HTTPS_PROXY'],
      settings: { caches: ['/Users/bea/.cargo'], noRead: [], linkAllow: [] },
    });
    expect(machine.settings).not.toHaveProperty('variables');
  });

  test.each([
    ['its own API, online', { here: true }, ['show_logs']],
    [
      'its own API, failed',
      { here: true, readiness: 'failed', status: null },
      ['try_again', 'show_logs'],
    ],
    [
      'another’s control plane, online',
      { here: false },
      ['stop', 'restart', 'show_logs', 'pair_again'],
    ],
    [
      'another’s control plane, stopped',
      { here: false, status: null, service: reportOf(true, false, true) },
      ['start', 'show_logs', 'pair_again'],
    ],
    [
      'another’s control plane, never paired',
      { here: false, status: null, service: reportOf(false, false, false) },
      ['pair'],
    ],
    [
      'another’s control plane, a pairing under way',
      {
        here: false,
        busy: 'pairing',
        status: statusOf('not_paired'),
        service: reportOf(false, false, false),
      },
      ['cancel_pairing'],
    ],
  ] as const)('Given %s, then the page may ask %o', (_case, facts, actions) => {
    expect(machineOf(facts as FactsOptions).actions).toEqual(actions);
  });

  test('Given the person’s sessions kept on their other machine, then the page may approve again, and names it; with this machine’s own API nothing of a pairing is told', () => {
    const signIn = {
      signedIn: true,
      keeping: 'keychain' as const,
      approval: 'declined' as const,
      otherMachine: 'bea-imac',
      reason: null,
    };
    const pairing = statusOf('not_paired', [], { code: 'K7QX-M2PA', approveUrl: null });

    const elsewhere = machineOf({ here: false, busy: 'pairing', status: pairing, signIn });
    expect(elsewhere.actions).toEqual(['show_logs', 'cancel_pairing', 'approve_again']);
    expect(elsewhere.pairing).toEqual({
      notice: 'declined',
      code: 'K7QX-M2PA',
      otherMachine: 'bea-imac',
      reason: null,
    });

    const here = machineOf({ here: true, busy: 'pairing', status: pairing, signIn });
    expect(here.actions).toEqual(['show_logs']);
    expect([here.pairing.notice, here.pairing.code]).toEqual([null, null]);
  });

  test('Given two jobs waiting for this machine’s confirmation, then the page is told how many, and may open its window again; with none, neither (D220)', () => {
    const asking = machineOf({
      here: true,
      status: statusOf('online', [], null, [ASKED, SECOND_ASKED]),
    });
    expect(asking.confirmationsWaiting).toBe(2);
    expect(asking.actions).toEqual(['show_logs', 'open_confirmation']);

    const none = machineOf({ here: true });
    expect(none.confirmationsWaiting).toBe(0);
    expect(none.actions).not.toContain('open_confirmation');
  });

  test('Given the logs in a file, then the page may open them, and is told why they did not open the last time; read by a command — systemd’s journal —, the page is told the command and offers no opening', () => {
    const file = machineOf({ here: true, logsNotOpened: 'Failed to open path' });
    expect(file.logs).toEqual({ command: null, notOpened: 'Failed to open path' });
    expect(file.actions).toContain('show_logs');

    const journal = machineOf({
      here: true,
      service: reportOf(true, true, true, false, SYSTEMD_LOGS),
    });
    expect(journal.logs).toEqual({ command: SYSTEMD_LOGS, notOpened: null });
    expect(journal.actions).not.toContain('show_logs');
  });
});
