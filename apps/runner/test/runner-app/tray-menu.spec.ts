import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { MenuItemSpec } from '../../src/runner-app/runner-app.interface';
import { AppViewUtils } from '../../src/runner-app/utils/app-view.utils';
import { AppWordsUtils } from '../../src/runner-app/utils/app-words.utils';
import { TrayMenuUtils } from '../../src/runner-app/utils/tray-menu.utils';
import { factsOf, IDENTITY, reportOf, statusOf } from './app-fixtures';
import type { FactsOptions } from './app-fixtures';

// The tray's menu, a pure function of the view.
const optional = new OptionalUtils();
const views = new AppViewUtils(new AppWordsUtils(new OptionalUtils()), optional);
const menu = new TrayMenuUtils(new AppWordsUtils(new OptionalUtils()), optional);

const menuOf = (options: FactsOptions): MenuItemSpec[] =>
  menu.itemsOf(views.viewOf(factsOf(options), IDENTITY), 'ready');
const labels = (items: readonly MenuItemSpec[]): string[] => items.map((item) => item.label);

describe('the tray’s menu', () => {
  test('Given the Runner online with two sessions and Tillerly Desktop 0.4.0 available, when its menu is drawn, then it says where it is and what it runs, then Stop, Restart, Download, the dashboard, this machine, Quit', () => {
    const items = menuOf({
      status: statusOf('online', [['ACME-143'], ['ACME-150']]),
      update: { phase: 'available', version: '0.4.0', percent: null },
    });

    expect(labels(items)).toEqual([
      'Online · bea-macbook',
      'tillerly.acme.example · Runner 0.3.0',
      '2 sessions: ACME-143, ACME-150',
      '',
      'Stop',
      'Restart',
      'Download',
      '',
      'Open Tillerly',
      'Open in the dashboard',
      'Settings of this machine…',
      'Show the logs',
      '',
      'Quit (the Runner keeps running)',
    ]);
    expect(labels(items.find((item) => item.kind === 'submenu')?.items ?? [])).toEqual([
      'Runner',
      'Harness',
      'Policies',
    ]);
    expect(items.filter((item) => item.kind === 'text').every((item) => !item.enabled)).toBe(true);
  });

  test('Given a session of a triage, which has no ticket, when the menu is drawn, then it is counted, not named', () => {
    expect(labels(menuOf({ status: statusOf('online', [[]]) }))).toContain('1 session');
  });

  test('Given the service stopped, when its menu is drawn, then it says the queued sessions wait, and offers Start', () => {
    const items = menuOf({ status: null, service: reportOf(true, false, true) });

    expect(labels(items).slice(0, 2)).toEqual([
      'Stopped · queued sessions wait',
      'tillerly.acme.example · Runner 0.3.0',
    ]);
    expect(items.filter((item) => item.kind === 'action').map((item) => item.action)).toContain(
      'start',
    );
  });

  test('Given a machine not paired, when its menu is drawn, then it offers to pair it, in the window', () => {
    const pair = menuOf({ status: null, service: reportOf(false, false, false) }).find(
      (item) => item.label === 'Pair this machine…',
    );

    expect(pair).toMatchObject({ kind: 'action', action: 'open_settings', enabled: true });
  });

  test('Given a command that failed, when the menu is drawn, then it says so and points at the window', () => {
    expect(labels(menuOf({ failure: { said: 'launchctl refused', command: null } }))).toContain(
      'The last command failed: see Settings of this machine',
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
