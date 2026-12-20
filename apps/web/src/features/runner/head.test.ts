import { describe, expect, test } from 'vitest';
import { desktopMachine } from '@/mocks/fixtures/machine';
import { myRunnerView, runnerView } from '@/mocks/fixtures/runner';
import { sessionView } from '@/mocks/fixtures/runs';
import { headFactsOf, headOf } from './head';

// What the head of Settings › This machine says (D206): each state of the machine, its sessions running,
// finishing or waiting, and where the facts come from — the application first, else the API.
describe('the state of the machine', () => {
  const facts = (paused: boolean, running: number, queued: number) => ({
    phase: 'online' as const,
    paused,
    running,
    queued,
  });

  test.each([
    ['nothing running', facts(false, 0, 3), 'head.ready', undefined],
    ['two running', facts(false, 2, 0), 'head.running', 2],
    ['paused, one running, two waiting', facts(true, 1, 2), 'head.finishing', 1],
    ['paused, two waiting', facts(true, 0, 2), 'head.waiting', 2],
    ['paused, nothing at all', facts(true, 0, 0), 'head.paused', undefined],
  ])('Given a machine online, %s, then its head says it', (_case, given, key, count) => {
    expect(headOf(given)).toMatchObject({ key });
    expect(headOf(given).count).toBe(count);
  });

  test.each([
    ['getting_ready', 'head.gettingReady', 'running'],
    ['repairing', 'head.repairing', 'running'],
    ['failed', 'head.failed', 'failed'],
    ['stopped', 'head.stopped', 'waiting'],
  ] as const)(
    'Given a machine %s, even paused, then its head says that first',
    (phase, key, glyph) => {
      expect(headOf({ phase, paused: true, running: 0, queued: 1 })).toEqual({ key, glyph });
    },
  );

  test('Given the application, then where the machine is comes from it; in a browser, from the API', () => {
    const mine = myRunnerView(runnerView({ online: false, state: 'offline', runningSessions: 0 }));
    const runs = [
      sessionView({ id: 'a', actorType: 'triage', slot: 1, status: 'queued' }),
      sessionView({ id: 'b', actorType: 'triage', slot: 1, status: 'running' }),
    ];

    expect(
      headFactsOf(mine, desktopMachine({ phase: 'getting_ready', sessions: 2 }), runs),
    ).toEqual({
      phase: 'getting_ready',
      paused: false,
      running: 2,
      queued: 1,
    });
    expect(headFactsOf(mine, null, []).phase).toBe('offline');
    expect(headFactsOf(myRunnerView(null), null, []).phase).toBe('not_paired');
  });

  test('Given the sessions not read while the person is paused, then the head says Paused alone', () => {
    const paused = myRunnerView(runnerView(), true);
    expect(headOf(headFactsOf(paused, desktopMachine(), undefined))).toEqual({
      glyph: 'waiting',
      key: 'head.paused',
    });
  });
});
