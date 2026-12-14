import { describe, expect, test } from 'vitest';
import { RUNNER_ANSWER_WAIT_MS } from '../../src/runners/runners.constants';
import { RunnerAnswerUtils } from '../../src/runners/utils/runner-answer.utils';

// RunnerAnswerUtils.answerOf, every rule by the API's clock: nothing asked, an answer that follows
// the ask, none yet within RUNNER_ANSWER_WAIT_MS, an answer to an earlier ask, silence past the
// wait, and an answer since to an ask the Runner never heard; and how the three dates of an ask move
// (D194): asked again, what was answered stays; answered, the ask it follows is never behind the one
// answered already, nor ahead of the last asked.

const ASKED = new Date('2026-10-10T12:00:00Z');
const at = (ms: number) => new Date(ASKED.getTime() + ms);

describe("RunnerAnswerUtils: whether the member's Runner answered what it was last asked, by the API's clock", () => {
  const answers = new RunnerAnswerUtils();

  test.each([
    ['nothing asked', { askedAt: null, answeredAskAt: null, answeredAt: null, now: at(0) }, 'none'],
    [
      'an answer that follows this ask',
      { askedAt: ASKED, answeredAskAt: ASKED, answeredAt: at(9_000), now: at(9_000) },
      'none',
    ],
    [
      'no answer yet, within the wait',
      { askedAt: ASKED, answeredAskAt: null, answeredAt: null, now: at(RUNNER_ANSWER_WAIT_MS - 1) },
      'waiting',
    ],
    [
      'an answer that arrived after the ask, but follows an earlier one (a check that started before)',
      { askedAt: ASKED, answeredAskAt: at(-1), answeredAt: at(5_000), now: at(5_000) },
      'waiting',
    ],
    [
      'no answer within the wait',
      { askedAt: ASKED, answeredAskAt: at(-1), answeredAt: at(-1), now: at(RUNNER_ANSWER_WAIT_MS) },
      'silent',
    ],
    [
      'no answer to it, but one since (the Runner never heard the ask)',
      {
        askedAt: ASKED,
        answeredAskAt: null,
        answeredAt: at(RUNNER_ANSWER_WAIT_MS + 1),
        now: at(RUNNER_ANSWER_WAIT_MS + 1),
      },
      'none',
    ],
  ])('Given %s, when it is read, then it is %s', (_case, facts, expected) => {
    expect(answers.answerOf(facts, facts.now)).toBe(expected);
  });

  test('Given an ask answered, when the Runner is asked again, then only when it was asked moves: what it answered stays', () => {
    const answered = { askedAt: ASKED, answeredAskAt: ASKED, answeredAt: at(9_000) };

    expect(answers.askedNow(answered, at(60_000))).toEqual({
      askedAt: at(60_000),
      answeredAskAt: ASKED,
      answeredAt: at(9_000),
    });
    expect(answers.askedNow(answered, null)).toEqual({
      askedAt: null,
      answeredAskAt: ASKED,
      answeredAt: at(9_000),
    });
  });

  test.each([
    ['the ask it names', ASKED, ASKED],
    ['an ask behind the one answered already (an answer that took longer)', at(-60_000), at(-1)],
    [
      'an ask ahead of the last asked (the Runner decides nothing the API did not ask)',
      at(60_000),
      ASKED,
    ],
    ['no ask (a reading nobody asked)', null, at(-1)],
  ])(
    'Given an ask awaited, when an answer arrives naming %s, then it answers %s, and it arrived now',
    (_case, reportedAskAt, expected) => {
      const awaited = { askedAt: ASKED, answeredAskAt: at(-1), answeredAt: at(-1) };

      expect(answers.answeredNow(awaited, reportedAskAt, at(5_000))).toEqual({
        askedAt: ASKED,
        answeredAskAt: expected,
        answeredAt: at(5_000),
      });
    },
  );
});
