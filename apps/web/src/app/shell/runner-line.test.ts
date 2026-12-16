import { describe, expect, test } from 'vitest';
import { myRunnerView, runnerView } from '@/mocks/fixtures/runner';
import { runnerLineOf } from './runner-line';

// The Runner's line of the sidebar (D138): online with its sessions and no glyph on its bot;
// connecting, offline and not paired, each with its glyph; nothing before it is first read, and
// unknown once that read failed.
describe('runnerLineOf', () => {
  test('Given a Runner online running two sessions, when the sidebar draws its line, then its icon has no glyph, and it says it is online and counts them', () => {
    expect(runnerLineOf(myRunnerView(runnerView({ runningSessions: 2 })), false)).toEqual({
      badge: null,
      label: 'runner.online',
      sessions: 2,
    });
  });

  test.each([
    [
      'paired, not connected yet',
      runnerView({ online: false, state: 'connecting', lastSeenAt: null }),
      'running',
      'runner.connecting',
    ],
    [
      'offline',
      runnerView({ online: false, state: 'offline', runningSessions: 3 }),
      'failed',
      'runner.offline',
    ],
    ['not paired', null, 'unset', 'runner.none'],
  ] as const)(
    'Given a Runner %s, when the sidebar draws its line, then it says so with its glyph on its icon and counts nothing',
    (_case, runner, badge, label) => {
      expect(runnerLineOf(myRunnerView(runner), false)).toEqual({ badge, label, sessions: null });
    },
  );

  test.each([
    ['online, two sessions finishing', runnerView({ runningSessions: 2 }), 2],
    ['offline', runnerView({ online: false, state: 'offline' }), null],
    ['not paired', null, null],
  ] as const)(
    'Given a person who paused their sessions, their Runner %s, when the sidebar draws its line, then it says Paused, before where the Runner is',
    (_case, runner, sessions) => {
      expect(runnerLineOf(myRunnerView(runner, true), false)).toEqual({
        badge: 'waiting',
        label: 'runner.paused',
        sessions,
      });
    },
  );

  test('Given the Runner not read yet, when the sidebar draws its line, then there is none; and once its read failed, it is unknown, with no glyph of a problem', () => {
    expect(runnerLineOf(undefined, false)).toBeNull();
    expect(runnerLineOf(undefined, true)).toEqual({
      badge: 'unset',
      label: 'runner.unknown',
      sessions: null,
    });
  });
});
