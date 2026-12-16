import type { HeardAsk } from '../connection/connection.interface';
import { Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { ErrorUtils } from '../common/utils/error.utils';
import { TextUtils } from '../common/utils/text.utils';
import { WORKTREE_FAILURE_MAX_CHARS } from '../protocol/worktrees/worktrees.constants';
import { WorktreeListingService } from './worktree-listing.service';
import { ControlPlane } from '../control-plane/control-plane.port';
import { WorktreesStopped } from './worktrees.errors';
import type { RunnerWorktreesListing } from './worktrees.interface';
import { CoalesceUtils } from '../common/utils/coalesce.utils';
import { RunningSessionsService } from '../ticket-tools/running-sessions.service';

// The worktrees of this Runner, as its member sees them on Settings › Worktrees (D84): listed
// at its hello, when a session ends, after a deletion and when the dashboard asks, and sent to the
// control plane, which keeps the last listing. A deletion names a worktree by the id this Runner listed
// it with: it lists them now, deletes that one — never a path the API names —, lists them again and
// sends that, with the deletion it answers and why it failed, if it did. Never on its own (D84).
//
// Listings and deletions run one after the other, each sent before the next starts: the API receives
// them in the order they were made, so the last listing it has is the latest. A listing asked while one
// waits is answered by that one. A revocation stops what runs and drops what waits.
@Injectable()
export class RunnerWorktreesService implements OnApplicationShutdown {
  private readonly logger = new Logger('Runner');
  // The last listing asked on the stream, by the API's clock; a deletion carries its own.
  private asked: HeardAsk | null = null;
  private readonly list: () => Promise<void>;
  private queue: Promise<void> = Promise.resolve();
  private stop = new AbortController();

  constructor(
    private readonly api: ControlPlane,
    private readonly listing: WorktreeListingService,
    private readonly sessions: RunningSessionsService,
    private readonly errors: ErrorUtils,
    private readonly text: TextUtils,
    coalesce: CoalesceUtils,
  ) {
    this.list = coalesce.coalesced(() => this.inQueue((signal) => this.listAndSend(signal)));
  }

  onApplicationShutdown(): void {
    this.stop.abort(new WorktreesStopped());
  }

  heard(ask: HeardAsk): void {
    this.asked = ask;
  }

  // Revoked: no ask of the person it was paired to is answered for the next one, what runs stops and
  // what waits is dropped.
  forget(): void {
    this.asked = null;
    this.stop.abort(new WorktreesStopped());
    this.stop = new AbortController();
  }

  // The worktrees listed now, sent. A failure to send is logged: the dashboard says the Runner did not
  // answer, and keeps the last listing.
  send(): Promise<void> {
    return this.list();
  }

  // A worktree deleted, by its id, after what was asked before it.
  remove(worktree: string, removal: HeardAsk): Promise<void> {
    return this.inQueue((signal) => this.removeAndSend(worktree, removal, signal));
  }

  private inQueue(work: (signal: AbortSignal) => Promise<void>): Promise<void> {
    const signal = this.stop.signal;
    this.queue = this.queue
      .then(() => {
        signal.throwIfAborted();
        return work(signal);
      })
      .catch((error: unknown) => this.logged(error));
    return this.queue;
  }

  // The last listing asked answered, with the tenant that asked it.
  private async listAndSend(signal: AbortSignal): Promise<void> {
    const asked = this.asked;
    const listed = await this.listedNow(signal);
    await this.api.worktrees({
      askedAt: asked?.askedAt ?? null,
      tenantId: asked?.tenantId ?? null,
      worktrees: listed.worktrees,
      failure: listed.failure,
      removal: null,
    });
  }

  // The deletion answered, with the tenant whose page asked it.
  private async removeAndSend(
    worktree: string,
    removal: HeardAsk,
    signal: AbortSignal,
  ): Promise<void> {
    const failure = await this.listing
      .listed(await this.folder(), () => this.sessions.slotDirs(), signal)
      .then((rows) => this.listing.remove(rows, worktree, () => this.sessions.slotDirs(), signal))
      .then(
        () => null,
        (error: unknown) => this.failureOf(error),
      );
    const askedAt = this.asked?.askedAt ?? null;
    const listed = await this.listedNow(signal);
    await this.api.worktrees({
      askedAt,
      tenantId: removal.tenantId,
      worktrees: listed.worktrees,
      failure: listed.failure,
      removal: { worktree, askedAt: removal.askedAt, failure },
    });
  }

  // Every worktree of this Runner listed now, as much as is sent; none and why, when it could not.
  private listedNow(signal: AbortSignal): Promise<RunnerWorktreesListing> {
    return this.folder()
      .then((folder) => this.listing.listed(folder, () => this.sessions.slotDirs(), signal))
      .then(
        (rows) => ({ worktrees: this.listing.sendable(rows), failure: null }),
        (error: unknown) => ({ worktrees: null, failure: this.failureOf(error) }),
      );
  }

  // The member's folder, read from the control plane.
  private async folder(): Promise<string | null> {
    return (await this.api.configuration()).repositoriesFolder;
  }

  private failureOf(error: unknown): string {
    return this.text.cut(this.errors.messageOf(error), WORKTREE_FAILURE_MAX_CHARS);
  }

  private logged(error: unknown): void {
    this.logger.warn(`Could not report the worktrees: ${this.errors.messageOf(error)}`);
  }
}
