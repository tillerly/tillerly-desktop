import type { RunnerEventType } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import { RUNNER_EVENTS } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { STATUS } from '../../http/http.constants';
import { FakeRefusal } from '../../http/http.errors';
import type { StreamEvent } from '../../runner/runner.interface';
import type { RunnerEvents } from '../../runner/runner-events.port';
import type { AcmeWorld } from '../../world/acme-world';
import type { PersonInTenant } from '../../world/world.interface';
import { RUNNER_OFFLINE } from '../runner-reports.constants';

// What a page asks of the person's Runner now: an event on its stream, with
// the instant of the ask by the fake's clock, which its answer carries back, and the tenant whose page
// asked it (runnerAskEventSchema); refused RUNNER_OFFLINE when no Runner of theirs is connected,
// as the API refuses it.
export class RunnerAsksUtils {
  constructor(
    private readonly world: AcmeWorld,
    private readonly events: RunnerEvents,
  ) {}

  // A check, a usage read, a scan or a listing of the worktrees: the instant of the ask.
  ask(asker: PersonInTenant, type: RunnerEventType): string {
    const askedAt = this.world.now();
    this.sent(asker.user.id, this.askOf(asker, type, askedAt));
    return askedAt;
  }

  // The same, asked only when a Runner of theirs is connected, never refused: the instant of the ask,
  // or null when none heard it — as the API asks again after a change (askIfConnected).
  askIfConnected(asker: PersonInTenant, type: RunnerEventType): string | null {
    const askedAt = this.world.now();
    return this.events.push(asker.user.id, this.askOf(asker, type, askedAt)) ? askedAt : null;
  }

  // A worktree the Runner listed, to delete (runnerRemoveWorktreeEventSchema).
  askToRemove(asker: PersonInTenant, worktree: string): string {
    const askedAt = this.world.now();
    this.sent(asker.user.id, {
      type: RUNNER_EVENTS.removeWorktree,
      data: { askedAt, tenantId: asker.tenant.id, worktree },
    });
    return askedAt;
  }

  private askOf(asker: PersonInTenant, type: RunnerEventType, askedAt: string): StreamEvent {
    return { type, data: { askedAt, tenantId: asker.tenant.id } };
  }

  private sent(userId: string, event: StreamEvent): void {
    if (!this.events.push(userId, event)) {
      throw new FakeRefusal(STATUS.conflict, RUNNER_OFFLINE.code, RUNNER_OFFLINE.message);
    }
  }
}
