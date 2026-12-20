import { describe, expect, test } from 'vitest';
import { myRunnerView, runnerView } from '@/mocks/fixtures/runner';
import { ASKED_FIRST, choicesOf, sessionsControlOf } from './pause';

// What the person may choose for their sessions (D204): Pause or Resume, then Stop now while one runs;
// nothing with no machine, but the end of a pause made before it went.
const running = (sessions: number) => runnerView({ runningSessions: sessions });

describe('choicesOf', () => {
  test.each([
    ['with nothing running', myRunnerView(running(0)), ['finish']],
    ['with a session running', myRunnerView(running(1)), ['finish', 'stop']],
    ['paused, with nothing running', myRunnerView(running(0), true), ['start']],
    ['paused, with a session finishing', myRunnerView(running(1), true), ['start', 'stop']],
    ['with no machine', myRunnerView(null), []],
    ['paused, with no machine any more', myRunnerView(null, true), ['start']],
  ] as const)(
    'Given a person %s, when the menu opens, then it offers %s',
    (_case, mine, offered) => {
      expect(choicesOf(mine)).toEqual(offered);
    },
  );

  test('Given the three choices, then only the one that ends what runs is asked first', () => {
    expect(ASKED_FIRST).toEqual({ start: false, finish: false, stop: true });
  });

  test.each([
    ['with nothing running', myRunnerView(running(0)), 'button'],
    ['paused, with nothing running', myRunnerView(running(0), true), 'button'],
    ['with a session running', myRunnerView(running(1)), 'menu'],
    ['paused, with a session finishing', myRunnerView(running(1), true), 'menu'],
  ] as const)('Given a person %s, then the choice is offered as a %s', (_case, mine, control) => {
    expect(sessionsControlOf(mine)).toBe(control);
  });
});
