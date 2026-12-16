import { describe, expect, test } from 'vitest';
import { desktopMachineSchema } from '../../src/bridge/bridge.validators';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { DesktopMachineUtils } from '../../src/app/machine/utils/desktop-machine.utils';
import { AppViewUtils } from '../../src/app/utils/app-view.utils';
import { AppWordsUtils } from '../../src/app/utils/app-words.utils';
import { factsOf, IDENTITY, reportOf, statusOf } from './app-fixtures';
import type { FactsOptions } from './app-fixtures';

// The machine as the dashboard's page is told it (D206): the application's view in facts, the actions the
// page may ask, nothing of a pairing with this machine's own API, and the contract of the bridge held.
const optional = new OptionalUtils();
const views = new AppViewUtils(new AppWordsUtils(optional), optional);
const machines = new DesktopMachineUtils(optional);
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
});
