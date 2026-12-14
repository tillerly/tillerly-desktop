import { Injectable } from '@nestjs/common';
import { assertNoRefusal } from '../common/assert';
import { OptionalUtils } from '../common/utils/optional.utils';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import { RunnerOwnersService } from './runner-owners.service';
import { RunnerStreamsService } from './runner-streams.service';
import { RunnerOffline } from './runners.errors';
import type { RunnerAskInput } from './runners.interface';
import type { RunnerRequest } from './runners.types';

// Whether the people's Runners are connected, and what a tenant's page asks of one (D194): read and
// written on its person's stream (RunnerStreamsService), whose phase is the one place the presence
// is kept. What a member's page asks goes to their person's Runner with the tenant that asked.
@Injectable()
export class RunnerPresenceService {
  constructor(
    private readonly streams: RunnerStreamsService,
    private readonly owners: RunnerOwnersService,
    private readonly optional: OptionalUtils,
  ) {}

  isConnected(userId: string): boolean {
    return this.streams.isConnected(userId);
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

  private async connectedUserOf(owner: OwnerRef): Promise<string> {
    const userId = await this.owners.userOf(owner);
    assertNoRefusal(this.isConnected(userId) ? null : new RunnerOffline());
    return userId;
  }

  private send(ask: RunnerAskInput): Date {
    const askedAt = new Date();
    this.streams.ask({
      userId: ask.userId,
      tenantId: ask.tenantId,
      request: ask.request,
      askedAt,
      worktree: ask.worktree,
    });
    return askedAt;
  }
}
