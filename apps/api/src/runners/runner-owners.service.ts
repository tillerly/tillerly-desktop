import { Injectable } from '@nestjs/common';
import { assertFound } from '../common/assert';
import { MemberNotFound } from '../members/members.errors';
import { MembersService } from '../members/members.service';
import { OptionalUtils } from '../common/utils/optional.utils';
import type { MemberUser } from '../members/members.interface';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';

// Whose a Runner is, from the work's side (D175): a Runner is a person's and serves every tenant
// of theirs, while a run, an ask of a page or a notification is a member's. The person a member is
// never changes, so it is kept once read — rebuilt by reading again after a restart; the memberships
// of a person do change (an invitation accepted, a deactivation), so they are read each time.
@Injectable()
export class RunnerOwnersService {
  private readonly users = new Map<string, string>();

  constructor(
    private readonly members: MembersService,
    private readonly optional: OptionalUtils,
  ) {}

  // The person a member is: the user whose Runner runs the member's work.
  async userOf(owner: OwnerRef): Promise<string> {
    const known = this.users.get(owner.memberId);
    const userId =
      known ??
      assertFound(await this.members.userIdOf(owner), () => new MemberNotFound(owner.memberId));
    this.users.set(owner.memberId, userId);
    return userId;
  }

  // The person each of these members of the tenant is, those not known yet read in one statement.
  async usersOf(
    tenant: TenantRef,
    memberIds: readonly string[],
  ): Promise<ReadonlyMap<string, string>> {
    const unknown = memberIds.filter((memberId) => !this.users.has(memberId));
    // A cache hit asks nothing.
    const read: MemberUser[] =
      unknown.length > 0 ? await this.members.userIdsOf(tenant, unknown) : [];
    read.forEach(({ memberId, userId }) => this.users.set(memberId, userId));
    return new Map(
      memberIds.flatMap((memberId) =>
        this.optional
          .listOf(this.users.get(memberId))
          .map((userId): [string, string] => [memberId, userId]),
      ),
    );
  }

  // The person of a member when it is known already — read before, or by the hello of the person's
  // Runner (ownersOf) —, without waiting; null when it is not.
  knownUserOf(owner: OwnerRef): string | null {
    return this.users.get(owner.memberId) ?? null;
  }

  // The person's memberships still there, in every tenant of theirs: whose work their Runner does —
  // each then known as theirs.
  async ownersOf(userId: string): Promise<OwnerRef[]> {
    const owners = await this.members.ownersOfUser(userId);
    owners.forEach((owner) => this.users.set(owner.memberId, userId));
    return owners;
  }
}
