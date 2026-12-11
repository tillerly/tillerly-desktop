import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { Subject } from 'rxjs';
import { assertNoRefusal } from '../common/assert';
import { ErrorUtils } from '../common/utils/error.utils';
import { OptionalUtils } from '../common/utils/optional.utils';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import { RunnerOwnersService } from './runner-owners.service';
import { RunnerRepository } from './runner.repository';
import { RUNNER_SEEN_EVERY_MS } from './runners.constants';
import { RunnerOffline } from './runners.errors';
import type { PairedRunnerRef, RunnerAsk, RunnerAskInput } from './runners.interface';
import type { RunnerRequest } from './runners.types';

// Which people's Runners are connected now — said hello, and their runs followed again — kept in
// memory by the API's side of the link (RemoteRunner), by person (D175), and when each was last
// seen, written to its row at the hello, every RUNNER_SEEN_EVERY_MS while connected, and when its
// stream closes. What a tenant's page asks of the person's Runner goes through here to the API's
// side of the link, which writes it on the Runner's stream with the tenant that asked.
@Injectable()
export class RunnerPresenceService implements OnModuleDestroy {
  private readonly logger = new Logger('RunnerPresence');
  private readonly connected = new Map<string, NodeJS.Timeout>();
  private readonly asked = new Subject<RunnerAsk>();
  readonly asks = this.asked.asObservable();

  constructor(
    private readonly runners: RunnerRepository,
    private readonly owners: RunnerOwnersService,
    private readonly errors: ErrorUtils,
    private readonly optional: OptionalUtils,
  ) {}

  onModuleDestroy(): void {
    this.connected.forEach((timer) => clearInterval(timer));
    this.connected.clear();
    this.asked.complete();
  }

  isConnected(userId: string): boolean {
    return this.connected.has(userId);
  }

  // Whether the Runner of the member's person is connected.
  async isOwnerConnected(owner: OwnerRef): Promise<boolean> {
    return this.isConnected(await this.owners.userOf(owner));
  }

  // Of these members of the tenant, those whose person's Runner is connected: one statement at most.
  async connectedMembersOf(tenant: TenantRef, memberIds: readonly string[]): Promise<Set<string>> {
    const users = await this.owners.usersOf(tenant, memberIds);
    return new Set(memberIds.filter((memberId) => this.isConnected(users.get(memberId) ?? '')));
  }

  // Check, Refresh, a listing of the folder or of the worktrees: refused RUNNER_OFFLINE when the
  // person's Runner is not connected. When it was asked, by the API's clock: its answer says which ask
  // it follows.
  async ask(owner: OwnerRef, request: RunnerRequest): Promise<Date> {
    const userId = await this.connectedUserOf(owner);
    return this.send({ userId, tenantId: owner.tenantId, request, worktree: null });
  }

  // The deletion of a worktree the Runner listed, by its id: refused as any ask.
  async askToRemove(owner: OwnerRef, worktree: string): Promise<Date> {
    const userId = await this.connectedUserOf(owner);
    return this.send({ userId, tenantId: owner.tenantId, request: 'removeWorktree', worktree });
  }

  // A change the Runner reads: asked when it is connected (when, by the API's clock), else nothing is
  // (null) — it checks again after its next hello.
  async askIfConnected(owner: OwnerRef, request: RunnerRequest): Promise<Date | null> {
    const userId = await this.owners.userOf(owner);
    return (
      this.optional
        .itemsWhen(this.isConnected(userId), [userId])
        .map((connected) =>
          this.send({ userId: connected, tenantId: owner.tenantId, request, worktree: null }),
        )[0] ?? null
    );
  }

  arrived(runner: PairedRunnerRef): void {
    clearInterval(this.connected.get(runner.userId));
    this.connected.set(
      runner.userId,
      setInterval(() => this.seen(runner), RUNNER_SEEN_EVERY_MS).unref(),
    );
    this.seen(runner);
  }

  left(runner: PairedRunnerRef): void {
    clearInterval(this.connected.get(runner.userId));
    this.connected.delete(runner.userId);
    this.seen(runner);
  }

  private async connectedUserOf(owner: OwnerRef): Promise<string> {
    const userId = await this.owners.userOf(owner);
    assertNoRefusal(this.isConnected(userId) ? null : new RunnerOffline());
    return userId;
  }

  private send(ask: RunnerAskInput): Date {
    const askedAt = new Date();
    this.asked.next({
      userId: ask.userId,
      tenantId: ask.tenantId,
      request: ask.request,
      askedAt,
      worktree: ask.worktree,
    });
    return askedAt;
  }

  // A write that fails is a warning: the API may be stopping, its database closed.
  private seen({ runnerId }: PairedRunnerRef): void {
    void this.runners.seen(runnerId, new Date()).catch((error: unknown) => {
      this.logger.warn(
        `Could not record when Runner ${runnerId} was seen: ${this.errors.messageOf(error)}`,
      );
    });
  }
}
