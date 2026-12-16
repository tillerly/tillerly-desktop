import { Injectable } from '@nestjs/common';
import { RunnerOwnersService } from '../../runners/runner-owners.service';
import { RunnersService } from '../../runners/runners.service';
import type { MyRunnerView } from '../../runners/runners.types';
import type { SignedInUser } from '../../tenancy/tenancy.interface';
import { RunQueueService } from '../queue/run-queue.service';
import type { PauseBody, SessionsChoice } from './pause.types';

// The person pauses and resumes their sessions (D204): the pause written first — from then on no start
// of theirs is written, and why each queued one waits is read again —, then, for Stop now, the ones
// running stopped.
@Injectable()
export class PauseService {
  // What each choice does to the person's sessions, in its order.
  private readonly choices: Readonly<Record<SessionsChoice, (userId: string) => Promise<void>>> = {
    start: (userId) => this.runners.savePause(userId, null),
    finish: (userId) => this.runners.savePause(userId, new Date()),
    stop: async (userId) => {
      await this.runners.savePause(userId, new Date());
      await this.queue.stopRunning(await this.owners.ownersOf(userId));
    },
  };

  constructor(
    private readonly runners: RunnersService,
    private readonly owners: RunnerOwnersService,
    private readonly queue: RunQueueService,
  ) {}

  async choose(user: SignedInUser, { sessions }: PauseBody): Promise<MyRunnerView> {
    await this.choices[sessions](user.userId);
    return this.runners.mine(user);
  }
}
