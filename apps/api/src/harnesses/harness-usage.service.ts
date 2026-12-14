import { Injectable } from '@nestjs/common';
import { assertFound } from '../common/assert';
import { RunnerOwnersService } from '../runners/runner-owners.service';
import { RunnerPresenceService } from '../runners/runner-presence.service';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import { HarnessDescriptors } from './descriptors/harness-descriptors';
import { HarnessRepository } from './harness.repository';
import { UNREAD_USAGE } from './harnesses.constants';
import { HarnessNotFound } from './harnesses.errors';
import type { HarnessMachineRecord, HarnessUsageAnswer } from './harnesses.interface';
import type { RunnerAskTimes } from '../runners/runners.interface';
import type { HarnessUsageReport } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type { HarnessUsageSource, HarnessUsageState, HarnessUsageView } from './harnesses.types';
import { HarnessUsageUtils } from './utils/harness-usage.utils';
import { RunnerAnswerUtils } from '../runners/utils/runner-answer.utils';

// How much of the plan of the harness account is used, as the harness itself tells it (/usage of
// Claude Code): the agents share the limits with everything else the human does with the account.
// The person's Runner reads it on its machine every 5 minutes, and when it is asked — Refresh, a
// change of the CLI or the login; the last reading and the last ask are kept per
// harness and person (D179, the plan usage is the machine's account's), in memory, and shown in
// every tenant of theirs whose login reads it. Nothing here starts a CLI.
@Injectable()
export class HarnessUsageService {
  private readonly answers = new Map<string, HarnessUsageAnswer>();
  private readonly asks = new Map<string, Date | null>();

  private readonly views: Record<
    HarnessUsageSource,
    (harness: HarnessMachineRecord, userId: string) => HarnessUsageView
  > = {
    api_key: (harness) =>
      this.blank(harness.id, 'api_key', 'The API key is billed per token: it has no plan limits.'),
    unsupported: (harness) =>
      this.blank(harness.id, 'unsupported', `${harness.name} does not tell the usage of its plan.`),
    read: (harness, userId) => this.readView(harness.id, userId),
  };

  constructor(
    private readonly harnesses: HarnessRepository,
    private readonly descriptors: HarnessDescriptors,
    private readonly presence: RunnerPresenceService,
    private readonly owners: RunnerOwnersService,
    private readonly sources: HarnessUsageUtils,
    private readonly runnerAnswers: RunnerAnswerUtils,
  ) {}

  async get(harnessId: string, owner: OwnerRef): Promise<HarnessUsageView> {
    const harness = assertFound(
      await this.harnesses.findMachine(harnessId, owner),
      () => new HarnessNotFound(harnessId),
    );
    const source = this.sources.sourceOf({
      authMode: harness.configuration.authMode,
      readable: this.descriptors.find(harness.key)?.readsUsage ?? false,
    });
    return this.views[source](harness, await this.owners.userOf(owner));
  }

  // Refresh: the person's Runner is asked to read it now, and answers with a reading; refused
  // RUNNER_OFFLINE when it is not connected.
  async refresh(harnessId: string, owner: OwnerRef): Promise<void> {
    assertFound(
      await this.harnesses.findMachine(harnessId, owner),
      () => new HarnessNotFound(harnessId),
    );
    const askedAt = await this.presence.ask(owner, 'usage');
    this.asked(harnessId, await this.owners.userOf(owner), askedAt);
  }

  // The last reading asked of the person's Runner, by the API's clock; null when it could not be
  // asked (not connected), and nothing is awaited.
  asked(harnessId: string, userId: string, askedAt: Date | null): void {
    this.asks.set(this.keyOf(harnessId, userId), askedAt);
  }

  // What the person's Runner read of a harness it has, by its key, and the ask it answers.
  async record(userId: string, { key, askedAt, reading }: HarnessUsageReport): Promise<void> {
    const harness = assertFound(
      (await this.harnesses.refs()).find((ref) => ref.key === key) ?? null,
      () => new HarnessNotFound(key),
    );
    const id = this.keyOf(harness.id, userId);
    const previous = this.answers.get(id) ?? UNREAD_USAGE;
    const now = new Date();
    const times = this.runnerAnswers.answeredNow(this.timesOf(id, previous), askedAt, now);
    this.answers.set(id, this.outcomeOf(reading, previous, times, now));
  }

  // The limits, read now; or why they could not be, over the limits read before.
  private outcomeOf(
    reading: HarnessUsageReport['reading'],
    previous: HarnessUsageAnswer,
    times: RunnerAskTimes,
    now: Date,
  ): HarnessUsageAnswer {
    switch (reading.outcome) {
      case 'ok':
        return {
          state: 'ok',
          windows: reading.windows,
          details: reading.details,
          message: null,
          readAt: now.toISOString(),
          answeredAt: times.answeredAt,
          answeredAskAt: times.answeredAskAt,
        };
      case 'error':
        return {
          state: 'error',
          windows: previous.windows,
          details: previous.details,
          message: reading.message,
          readAt: previous.readAt,
          answeredAt: times.answeredAt,
          answeredAskAt: times.answeredAskAt,
        };
      default: {
        const exhaustive: never = reading;
        return exhaustive;
      }
    }
  }

  // The last reading the Runner answered (none yet: unread), and whether it answered what it was
  // last asked.
  private readView(harnessId: string, userId: string): HarnessUsageView {
    const id = this.keyOf(harnessId, userId);
    const read = this.answers.get(id) ?? UNREAD_USAGE;
    return {
      harnessId,
      state: read.state,
      windows: read.windows,
      details: read.details,
      message: read.message,
      readAt: read.readAt,
      answer: this.runnerAnswers.answerOf(this.timesOf(id, read), new Date()),
    };
  }

  // The dates of the reading asked of the person's Runner, and of its last answer (D194).
  private timesOf(id: string, read: HarnessUsageAnswer): RunnerAskTimes {
    return {
      askedAt: this.asks.get(id) ?? null,
      answeredAskAt: read.answeredAskAt,
      answeredAt: read.answeredAt,
    };
  }

  private blank(harnessId: string, state: HarnessUsageState, message: string): HarnessUsageView {
    return { harnessId, state, windows: [], details: null, message, readAt: null, answer: 'none' };
  }

  private keyOf(harnessId: string, userId: string): string {
    return `${harnessId}:${userId}`;
  }
}
