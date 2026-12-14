import { Injectable } from '@nestjs/common';
import { RUNNER_ANSWER_WAIT_MS } from '../runners.constants';
import type {
  AnsweredAskFacts,
  RunnerAnswerRule,
  RunnerAnswerTimes,
  RunnerAskTimes,
} from '../runners.interface';
import type { RunnerAnswer } from '../runners.types';

// Whether the member's Runner answered what it was last asked — a check or a reading of a harness,
// a scan of its folder —, all by the API's clock, so that the Runner's own
// clock decides nothing: an answer says which ask it follows. The three dates are one shape
// (RunnerAskTimes, D194), moved here by the ask and by the answer, wherever they are kept.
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

  answerOf(asked: RunnerAskTimes, now: Date): RunnerAnswer {
    const times: RunnerAnswerTimes = {
      asked: this.timeOf(asked.askedAt),
      answeredAsk: this.timeOf(asked.answeredAskAt),
      answered: this.timeOf(asked.answeredAt),
      now: now.getTime(),
    };
    return this.rules.find((rule) => rule.holds(times))?.answer ?? 'silent';
  }

  // The dates once the Runner is asked again, at `at` (null: it could not be asked): what it last
  // answered stays.
  askedNow(times: RunnerAskTimes, at: Date | null): RunnerAskTimes {
    return { askedAt: at, answeredAskAt: times.answeredAskAt, answeredAt: times.answeredAt };
  }

  // The dates once an answer arrives, at `now`, naming the ask it follows (reportedAskAt): the ask it
  // answers is answeredAskOf's.
  answeredNow(times: RunnerAskTimes, reportedAskAt: Date | null, now: Date): RunnerAskTimes {
    return {
      askedAt: times.askedAt,
      answeredAskAt: this.answeredAskOf({
        askedAt: times.askedAt,
        answeredAskAt: times.answeredAskAt,
        reportedAskAt,
      }),
      answeredAt: now,
    };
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
