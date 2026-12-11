import { Injectable } from '@nestjs/common';
import { RUNNER_ANSWER_WAIT_MS } from '../runners.constants';
import type {
  AnsweredAskFacts,
  RunnerAnswerFacts,
  RunnerAnswerRule,
  RunnerAnswerTimes,
} from '../runners.interface';
import type { RunnerAnswer } from '../runners.types';

// Whether the member's Runner answered what it was last asked — a check or a reading of a harness,
// a scan of its folder —, all by the API's clock, so that the Runner's own
// clock decides nothing: an answer says which ask it follows.
@Injectable()
export class RunnerAnswerUtils {
  // The first that holds: nothing awaited (nothing asked, or the ask answered); awaited still; nothing
  // awaited either when the Runner answered since without having heard the ask (it was not connected
  // when it was written); else no answer came.
  private readonly rules: readonly RunnerAnswerRule[] = [
    { holds: ({ asked, answeredAsk }) => asked <= answeredAsk, answer: 'none' },
    { holds: ({ asked, now }) => now - asked < RUNNER_ANSWER_WAIT_MS, answer: 'waiting' },
    { holds: ({ asked, answered }) => answered > asked, answer: 'none' },
  ];

  answerOf({ askedAt, answeredAskAt, answeredAt, now }: RunnerAnswerFacts): RunnerAnswer {
    const times: RunnerAnswerTimes = {
      asked: this.timeOf(askedAt),
      answeredAsk: this.timeOf(answeredAskAt),
      answered: this.timeOf(answeredAt),
      now: now.getTime(),
    };
    return this.rules.find((rule) => rule.holds(times))?.answer ?? 'silent';
  }

  // The ask answered once an answer that follows reportedAskAt lands: never one behind the ask answered
  // already — an answer that took longer lands after a later one —, nor one ahead of the last asked,
  // since the Runner's word decides nothing the API did not ask.
  answeredAskOf({ askedAt, answeredAskAt, reportedAskAt }: AnsweredAskFacts): Date | null {
    const reported = Math.min(this.timeOf(reportedAskAt), this.timeOf(askedAt));
    const answered = Math.max(reported, this.timeOf(answeredAskAt));
    return Number.isFinite(answered) ? new Date(answered) : null;
  }

  private timeOf(date: Date | null): number {
    return date?.getTime() ?? Number.NEGATIVE_INFINITY;
  }
}
