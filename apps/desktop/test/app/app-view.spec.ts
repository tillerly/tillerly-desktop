import type { DesktopUpdate } from '../../src/bridge/bridge.types';
import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { AppViewUtils } from '../../src/app/utils/app-view.utils';
import { AppWordsUtils } from '../../src/app/utils/app-words.utils';
import { factsOf, IDENTITY, reportOf, statusOf } from './app-fixtures';

// What the Runner app shows (D157): one view of what it knows, the menu's and the
// window's.
const views = new AppViewUtils(new AppWordsUtils(new OptionalUtils()), new OptionalUtils());

describe('the Runner app’s view (D157)', () => {
  test.each([
    ['the Runner online on its socket', factsOf(), 'online', 'settings', 'online'],
    [
      'no Runner on its socket, its service stopped until start',
      factsOf({ status: null, service: reportOf(true, false, true) }),
      'stopped',
      'settings',
      'stopped',
    ],
    [
      'no Runner on its socket, its service not installed',
      factsOf({ status: null, service: reportOf(false, false, true) }),
      'stopped',
      'settings',
      'stopped',
    ],
    [
      'no pairing',
      factsOf({ status: null, service: reportOf(true, true, false) }),
      'not_paired',
      'pairing',
      'problem',
    ],
    [
      'its service enabled, the Runner not on its socket yet',
      factsOf({ status: null }),
      'connecting',
      'settings',
      'connecting',
    ],
    [
      'the service not read yet',
      factsOf({ status: null, service: null }),
      'connecting',
      'settings',
      'connecting',
    ],
    [
      'the Runner revoked',
      factsOf({ status: statusOf('revoked') }),
      'revoked',
      'pairing',
      'problem',
    ],
    ['a stop under way', factsOf({ busy: 'stopping' }), 'stopping', 'settings', 'connecting'],
    [
      'a pairing whose Runner is online',
      factsOf({ busy: 'pairing' }),
      'starting',
      'settings',
      'connecting',
    ],
    [
      'a pairing whose Runner asks for its code',
      factsOf({ busy: 'pairing', status: statusOf('not_paired') }),
      'pairing',
      'pairing',
      'problem',
    ],
  ] as const)(
    'Given %s, when it is shown, then it is %s, its part %s, the tray’s mark %s',
    (_, facts, phase, screen, icon) => {
      const view = views.viewOf(facts, IDENTITY);

      expect([view.phase, view.waitsForPairing, view.icon]).toEqual([
        phase,
        screen === 'pairing',
        icon,
      ]);
    },
  );

  test('Given the Runner online and Tillerly Desktop 0.4.0 available, when it is shown, then it offers Stop, Restart and Download, saying it is available; while a command runs, nothing', () => {
    const available: DesktopUpdate = { phase: 'available', version: '0.4.0', percent: null };

    expect(views.viewOf(factsOf({ update: available }), IDENTITY)).toMatchObject({
      offered: ['stop', 'restart', 'download_update'],
      lines: { update: 'Tillerly 0.4.0 is available.' },
    });
    expect(
      views.viewOf(factsOf({ update: available, busy: 'restarting' }), IDENTITY).offered,
    ).toEqual([]);
  });

  test.each([
    [{ phase: 'none', version: null, percent: null }, [], null],
    [
      { phase: 'downloading', version: '0.4.0', percent: 42 },
      [],
      'Downloading Tillerly 0.4.0… 42%',
    ],
    [
      { phase: 'ready', version: '0.4.0', percent: 100 },
      ['restart_to_update'],
      'Tillerly 0.4.0 is ready.',
    ],
    [
      { phase: 'failed', version: '0.4.0', percent: null },
      ['retry_update'],
      'The download did not finish.',
    ],
  ] as const)(
    'Given the update %o, when it is shown, then it offers %o and says %s',
    (update, offered, line) => {
      const view = views.viewOf(factsOf({ update }), IDENTITY);

      expect(view.offered).toEqual(['stop', 'restart'].concat(offered));
      expect(view.lines.update).toBe(line);
    },
  );

  test('Given a service stopped, when it is shown, then it offers Start; the variables by their names, the logs, the day it was paired', () => {
    const view = views.viewOf(
      factsOf({ status: null, service: reportOf(true, false, true) }),
      IDENTITY,
    );

    expect(view.offered).toEqual(['start']);
    expect(view.variables).toEqual(['HTTPS_PROXY']);
    expect(view.machine).toEqual({
      installed: true,
      dataDir: '/Users/bea/.tillerly',
      pairedAt: '2026-10-24T09:00:00.000Z',
      pairingForgotten: false,
      logs: '/Users/bea/Library/Logs/tillerly-runner.log',
      logsNotOpened: null,
      asksAgain: false,
    });
    expect(view.host).toBe('tillerly.acme.example');
  });

  test('Given no service installed, when it is shown, then it has no logs to show', () => {
    expect(
      views.viewOf(factsOf({ status: null, service: reportOf(false, false, true) }), IDENTITY)
        .machine.logs,
    ).toBeNull();
  });

  describe('a command of the app under way', () => {
    test('Given a command running, when the view is built, then it says so, and not once it ended: the window asks for no other meanwhile', () => {
      expect(views.viewOf(factsOf({ busy: 'stopping' }), IDENTITY).busy).toBe(true);
      expect(views.viewOf(factsOf(), IDENTITY).busy).toBe(false);
    });
  });
});

describe('This machine’s pairing line (D180)', () => {
  const signInOf = (
    signedIn: boolean,
    approval: 'waiting' | 'approving' | 'declined' | 'refused',
    reason: string | null = null,
  ) => ({ signedIn, keeping: 'keychain' as const, approval, otherMachine: 'bea-imac', reason });
  const pairing = statusOf('not_paired', [], { code: 'K7QX-M2PA', approveUrl: null });

  test.each([
    ['not signed in', signInOf(false, 'waiting'), 'sign_in'],
    ['signed in, the pairing under way', signInOf(true, 'approving'), 'pairing'],
    [
      'the person kept their sessions on their other machine',
      signInOf(true, 'declined'),
      'declined',
    ],
    ['a refusal', signInOf(true, 'refused'), 'refused'],
  ] as const)('Given %s, when the view is built, then the line is %s', (_case, signIn, notice) => {
    const view = views.viewOf(factsOf({ status: pairing, busy: 'pairing', signIn }), IDENTITY);

    expect(view.signIn.notice).toBe(notice);
  });

  test('Given a refusal with no reason (the control plane did not answer), then the window says so; with one, the control plane’s', () => {
    const silent = views.viewOf(factsOf({ signIn: signInOf(true, 'refused') }), IDENTITY);
    const said = views.viewOf(
      factsOf({ signIn: signInOf(true, 'refused', 'This code expired') }),
      IDENTITY,
    );

    expect(silent.signIn.reason).toBeNull();
    expect(said.signIn.reason).toBe('This code expired');
  });

  test('Given a machine online and signed in, then no line', () => {
    expect(views.viewOf(factsOf(), IDENTITY).signIn.notice).toBeNull();
  });
});

describe('this machine with its own API (D205)', () => {
  test.each([
    ['not paired', factsOf({ here: true, status: null, service: reportOf(true, true, false) })],
    [
      'stopped by an earlier version',
      factsOf({ here: true, status: null, service: reportOf(true, false, true) }),
    ],
    ['no Runner on its socket yet', factsOf({ here: true, status: null })],
    ['its API out of the Runner’s reach', factsOf({ here: true, status: statusOf('offline') })],
    [
      'a pairing under way',
      factsOf({ here: true, busy: 'pairing', status: statusOf('not_paired') }),
    ],
  ] as const)(
    'Given %s, when it is shown, then it is getting ready: no pairing, no code, nothing to start',
    (_case, facts) => {
      const view = views.viewOf(facts, IDENTITY);

      expect([view.phase, view.waitsForPairing, view.icon]).toEqual([
        'getting_ready',
        false,
        'connecting',
      ]);
      expect(view.lines.phase).toBe('Getting ready…');
      expect(view.lines.why).toBeNull();
      expect(view.offered).toEqual([]);
    },
  );

  test.each([
    ['not answering', factsOf({ here: true, readiness: 'repairing', status: null })],
    [
      'out of its API’s reach',
      factsOf({ here: true, readiness: 'repairing', status: statusOf('offline') }),
    ],
  ] as const)(
    'Given a Runner silent for a minute, %s, when it is repaired, then the machine is said getting ready again: nothing to start',
    (_case, facts) => {
      const view = views.viewOf(facts, IDENTITY);

      expect([view.phase, view.icon]).toEqual(['repairing', 'connecting']);
      expect(view.lines.phase).toBe('Tillerly is getting this machine ready again…');
      expect(view.offered).toEqual([]);
    },
  );

  test('Given a Runner repaired that answers, when it is shown, then it is online: the repair is no longer said', () => {
    const view = views.viewOf(factsOf({ here: true, readiness: 'repairing' }), IDENTITY);

    expect(view.phase).toBe('online');
  });

  test('Given another’s control plane, when the readiness is repairing, then the Runner’s own phase is said: nothing is repaired there', () => {
    const view = views.viewOf(
      factsOf({ here: false, readiness: 'repairing', status: statusOf('offline') }),
      IDENTITY,
    );

    expect(view.phase).toBe('offline');
  });

  test('Given the Runner online, when it is shown, then neither Stop nor Restart is offered; an update still is', () => {
    const view = views.viewOf(
      factsOf({ here: true, update: { phase: 'available', version: '0.4.0', percent: null } }),
      IDENTITY,
    );

    expect(view.phase).toBe('online');
    expect(view.offered).toEqual(['download_update']);
  });

  const refused = {
    signedIn: true,
    keeping: 'keychain' as const,
    approval: 'refused' as const,
    otherMachine: null,
  };
  const ended = { said: 'launchctl bootstrap failed', command: null };
  const installedNotRunning = reportOf(true, false, true);

  test.each([
    [
      'its pairing refused',
      factsOf({
        here: true,
        readiness: 'failed',
        status: null,
        signIn: {
          signedIn: refused.signedIn,
          keeping: refused.keeping,
          approval: refused.approval,
          otherMachine: null,
          reason: 'This code expired',
        },
      }),
      'Tillerly did not accept this machine: This code expired.',
    ],
    [
      'its API that did not answer the pairing',
      factsOf({
        here: true,
        readiness: 'failed',
        status: null,
        signIn: {
          signedIn: refused.signedIn,
          keeping: refused.keeping,
          approval: refused.approval,
          otherMachine: null,
          reason: null,
        },
      }),
      'Tillerly did not accept this machine: it did not answer.',
    ],
    [
      'a service that could not be written',
      factsOf({ here: true, readiness: 'failed', status: null, failure: ended }),
      'What runs them on this machine could not be started.',
    ],
    [
      'a Runner that ends as it starts',
      factsOf({ here: true, readiness: 'failed', status: null, service: installedNotRunning }),
      'What runs them on this machine stops as soon as it starts. The logs say why.',
    ],
    [
      'a Runner that runs and says nothing',
      factsOf({ here: true, readiness: 'failed', status: null }),
      'What runs them on this machine does not answer. The logs say why.',
    ],
  ])(
    'Given a failure, %s, then it says so and why, with Try again and the logs',
    (_case, facts, why) => {
      const view = views.viewOf(facts, IDENTITY);

      expect(view.lines.phase).toBe('Tillerly can’t run sessions');
      expect(view.lines.why).toBe(why);
      expect(view.icon).toBe('problem');
      expect(view.offered).toEqual(['try_again', 'show_logs']);
    },
  );

  test('Given a pairing forgotten, then the application pairs this machine by itself with its own API, and not with another’s, where it was revoked; with no control plane known yet, neither', () => {
    const unpaired = { status: null, service: reportOf(true, true, false, true) };

    expect(
      views.viewOf(factsOf({ here: true, status: null, service: unpaired.service }), IDENTITY)
        .pairsItself,
    ).toBe(true);
    expect(
      views.viewOf(factsOf({ here: false, status: null, service: unpaired.service }), IDENTITY)
        .pairsItself,
    ).toBe(false);
    expect(
      views.viewOf(
        factsOf({ here: true, status: null, service: unpaired.service, controlPlane: null }),
        IDENTITY,
      ).pairsItself,
    ).toBe(false);
  });

  test('Given a machine paired again since, with nothing confirmed, then it says what it had confirmed is asked again; once a line is confirmed, or never unpaired, it does not', () => {
    const line = {
      id: 'c1',
      variable: null,
      command: 'docker compose up',
      confirmedAt: '2026-12-16T09:00:00.000Z',
    };
    const asksAgain = (forgotten: boolean, confirmed: (typeof line)[]): boolean =>
      views.viewOf(
        factsOf({
          here: true,
          service: reportOf(true, true, true, forgotten),
          status: statusOf('online', [], null, [], confirmed),
        }),
        IDENTITY,
      ).machine.asksAgain;

    expect([asksAgain(true, []), asksAgain(true, [line]), asksAgain(false, [])]).toEqual([
      true,
      false,
      false,
    ]);
  });
});
