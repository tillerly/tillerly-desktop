import { Injectable } from '@nestjs/common';
import type { RunnerAsk } from '../../../runners/runners.interface';
import type { RunnerRequest } from '../../../runners/runners.types';
import type {
  RunnerAskEvent,
  RunnerRemoveWorktreeEvent,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';

// What an ask of a page writes on its person's Runner's stream: when it was asked,
// by the API's clock, and the tenant whose page asked it — and, for a deletion, the worktree by the id
// the Runner listed it with. One shape per kind of ask, every field written.
@Injectable()
export class RunnerAskEventsUtils {
  private readonly shapes: Record<
    RunnerRequest,
    (ask: RunnerAsk) => RunnerAskEvent | RunnerRemoveWorktreeEvent
  > = {
    check: (ask) => this.askOf(ask),
    usage: (ask) => this.askOf(ask),
    scan: (ask) => this.askOf(ask),
    worktrees: (ask) => this.askOf(ask),
    removeWorktree: (ask) => this.removalOf(ask),
  };

  eventOf(ask: RunnerAsk): RunnerAskEvent | RunnerRemoveWorktreeEvent {
    return this.shapes[ask.request](ask);
  }

  private askOf({ askedAt, tenantId }: RunnerAsk): RunnerAskEvent {
    return { askedAt: askedAt.toISOString(), tenantId };
  }

  private removalOf({ askedAt, tenantId, worktree }: RunnerAsk): RunnerRemoveWorktreeEvent {
    return { askedAt: askedAt.toISOString(), tenantId, worktree: worktree ?? '' };
  }
}
