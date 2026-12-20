import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { MenuItemSpec } from '../../src/app/runner-app.interface';
import { AppViewUtils } from '../../src/app/utils/app-view.utils';
import { AppWordsUtils } from '../../src/app/utils/app-words.utils';
import { TrayMenuUtils } from '../../src/app/utils/tray-menu.utils';
import { ASKED, factsOf, IDENTITY, reportOf, SECOND_ASKED, statusOf } from './app-fixtures';
import type { FactsOptions } from './app-fixtures';

// The tray's menu, a pure function of the view.
const optional = new OptionalUtils();
const views = new AppViewUtils(new AppWordsUtils(new OptionalUtils()), optional);
const menu = new TrayMenuUtils(new AppWordsUtils(new OptionalUtils()), optional);

const menuOf = (options: FactsOptions): MenuItemSpec[] =>
  menu.itemsOf(views.viewOf(factsOf(options), IDENTITY), 'ready');
const labels = (items: readonly MenuItemSpec[]): string[] => items.map((item) => item.label);

describe('the tray’s menu', () => {
  test('Given the Runner online with two sessions and Tillerly Desktop 0.4.0 available, when its menu is drawn, then it says where it is and what it runs, then Stop, Restart, Download, Open Tillerly and Quit: the rest of the machine is on its page', () => {
    const items = menuOf({
      status: statusOf('online', [['ACME-143'], ['ACME-150']]),
      update: { phase: 'available', version: '0.4.0', percent: null },
    });

    expect(labels(items)).toEqual([
      'Online · bea-macbook',
      'tillerly.acme.example · Tillerly 0.3.0',
      '2 sessions: ACME-143, ACME-150',
      '',
      'Stop',
      'Restart',
      'Download',
      '',
      'Open Tillerly',
      '',
      'Quit (your agents keep working)',
    ]);
    expect(items.filter((item) => item.kind === 'text').every((item) => !item.enabled)).toBe(true);
  });

  test('Given two jobs waiting for this machine’s confirmation, when the menu is drawn, then Confirm on this machine, counted, comes first of what it offers and opens their window again; with none, it is not there (D220)', () => {
    const items = menuOf({ status: statusOf('online', [], null, [ASKED, SECOND_ASKED]) });
    const first = items.findIndex((item) => item.kind === 'separator') + 1;

    expect(items[first]).toEqual({
      kind: 'action',
      label: 'Confirm on this machine (2)',
      action: 'open_confirmation',
      enabled: true,
      items: [],
    });
    expect(labels(menuOf({}))).not.toContain('Confirm on this machine (0)');
    expect(menuOf({}).map((item) => item.action)).not.toContain('open_confirmation');
  });

  test('Given the logs that did not open, when the menu is drawn, then it says what the system said', () => {
    expect(labels(menuOf({ logsNotOpened: 'Failed to open path' }))).toContain(
      'The logs did not open: Failed to open path',
    );
    expect(labels(menuOf({})).some((label) => label.startsWith('The logs did not open'))).toBe(
      false,
    );
  });

  test('Given a session of a triage, which has no ticket, when the menu is drawn, then it is counted, not named', () => {
    expect(labels(menuOf({ status: statusOf('online', [[]]) }))).toContain('1 session');
  });

  test.each([
    ['not paused, nothing running', false, [], ['Pause'], 'Online · bea-macbook'],
    [
      'not paused, a session running',
      false,
      [['ACME-143']],
      ['Pause', 'Stop now…'],
      'Online · bea-macbook',
    ],
    ['paused, nothing running', true, [], ['Resume'], 'Paused · no session starts'],
    [
      'paused, a session running',
      true,
      [['ACME-143']],
      ['Resume', 'Stop now…'],
      'Paused · 1 session finishing',
    ],
  ] as const)(
    'Given the person’s sessions %s, when the menu is drawn, then it says so and offers what they may choose, before the Runner’s own actions',
    (_case, paused, sessions, offered, line) => {
      const items = menuOf({
        status: statusOf(
          'online',
          sessions.map((keys) => Array.from(keys)),
        ),
        paused,
      });
      const first = items.findIndex((item) => item.kind === 'separator') + 1;

      expect(items[0]?.label).toBe(line);
      expect(labels(items.slice(first, first + offered.length + 1))).toEqual(
        Array.from<string>(offered).concat('Stop'),
      );
    },
  );

  test('Given the pause not known — nobody signed in —, when the menu is drawn, then it offers neither Pause nor Resume', () => {
    expect(labels(menuOf({}))).not.toContain('Pause');
    expect(labels(menuOf({}))).not.toContain('Resume');
  });

  test('Given the person paused and their Runner out of reach, when the menu is drawn, then it says where the Runner is, the pause still theirs to end', () => {
    const items = menuOf({ status: statusOf('offline'), paused: true });

    expect(items[0]?.label).toContain('Cannot reach');
    expect(labels(items)).toContain('Resume');
  });

  test('Given the service stopped, when its menu is drawn, then it says the queued sessions wait, and offers Start', () => {
    const items = menuOf({ status: null, service: reportOf(true, false, true) });

    expect(labels(items).slice(0, 2)).toEqual([
      'Stopped · queued sessions wait',
      'tillerly.acme.example · Tillerly 0.3.0',
    ]);
    expect(items.filter((item) => item.kind === 'action').map((item) => item.action)).toContain(
      'start',
    );
  });

  test('Given a machine not paired, when its menu is drawn, then it offers to pair it, on its page', () => {
    const pair = menuOf({ status: null, service: reportOf(false, false, false) }).find(
      (item) => item.label === 'Pair this machine…',
    );

    expect(pair).toMatchObject({ kind: 'action', action: 'open_machine', enabled: true });
  });

  test('Given a command that failed, when the menu is drawn, then it says so and points at the machine’s page', () => {
    expect(labels(menuOf({ failure: { said: 'launchctl refused', command: null } }))).toContain(
      'The last command failed: see Settings › This machine',
    );
  });

  test('Given this machine’s API whose start failed, no control plane known, when the menu is drawn, then it says Tillerly could not start and Open Tillerly opens its window, which says why', () => {
    const items = menu.itemsOf(views.viewOf(factsOf({ controlPlane: null }), IDENTITY), 'failed');

    expect(labels(items)).toContain('Tillerly could not start');
    expect(items.find((item) => item.label === 'Open Tillerly')).toMatchObject({
      action: 'open_tillerly',
      enabled: true,
    });
    expect(
      labels(menu.itemsOf(views.viewOf(factsOf({ controlPlane: null }), IDENTITY), 'ready')),
    ).not.toContain('Tillerly could not start');
  });
});

describe('the tray’s menu on this machine’s own API (D205)', () => {
  test('Given the Runner online, when the menu is drawn, then it offers nothing of a Runner to run: no Stop, Restart nor Pair', () => {
    const shown = labels(menuOf({ here: true }));

    expect(shown).not.toContain('Stop');
    expect(shown).not.toContain('Restart');
    expect(
      labels(menuOf({ here: true, status: null, service: reportOf(true, true, false) })),
    ).not.toContain('Pair this machine…');
  });

  test('Given this machine failed, when the menu is drawn, then it says so and why first, with Try again; the logs are named once', () => {
    const shown = labels(menuOf({ here: true, readiness: 'failed', status: null }));

    expect(shown.slice(0, 2)).toEqual([
      'Tillerly can’t run sessions',
      'What runs them on this machine does not answer. The logs say why.',
    ]);
    expect(shown).toContain('Try again');
    expect(shown.filter((label) => label === 'Show the logs')).toHaveLength(1);
  });
});
