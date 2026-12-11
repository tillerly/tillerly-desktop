import { IdentityRequestUtils } from '../../src/common/utils/identity-request.utils';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, test } from 'vitest';
import { Identity } from '../../src/tenancy/identity.port';
import type { DomainError } from '../../src/common/domain-error';
import { MemberGuard } from '../../src/members/member.guard';
import type { MembersService } from '../../src/members/members.service';
import { OrganizationOnly } from '../../src/members/organization-only.decorator';
import { SignedInAsUser } from '../../src/members/signed-in-as-user.decorator';
import { SignedInByToken } from '../../src/members/signed-in-by-token.decorator';
import { WithoutTeam } from '../../src/members/without-team.decorator';
import { NotSignedIn } from '../../src/members/members.errors';
import type {
  CurrentMember,
  MemberAccess,
  MemberHolder,
} from '../../src/members/members.interface';
import type { Entitlement } from '../../src/entitlements/entitlements.types';
import { MemberAccessUtils } from '../../src/members/utils/member-access.utils';
import type { IdentityRequest, SignedInUser } from '../../src/tenancy/tenancy.interface';

// The users of the guard's tests, by their id.
type UserName = 'user-1' | 'user-2' | 'user-3' | 'user-4';

// The tenants a route may name: user-1's organization, user-4's own tenant, nobody's.
type TenantName = 'organization-1' | 'personal-4' | 'nobody';

const memberOf = (
  userId: UserName,
  tenantId: string,
  kind: CurrentMember['tenantKind'],
  teams: CurrentMember['teams'],
): CurrentMember => ({
  userId,
  memberId: `member-of-${userId}`,
  tenantId,
  tenantKind: kind,
  organizationRole: kind === 'organization' ? 'member' : null,
  teams,
});

const MEMBER = memberOf('user-1', 'organization-1', 'organization', [
  { teamId: 'team-1', role: 'admin' },
]);
const OF_NO_TEAM = memberOf('user-2', 'organization-1', 'organization', []);
// user-4 works alone, in their own tenant: no team, no role.
const ALONE = memberOf('user-4', 'personal-4', 'personal', []);

// The member each user is in their organization, the routes of before: user-3 and user-4 are of
// none.
const IN_THEIR_ORGANIZATION: Record<UserName, CurrentMember | null> = {
  'user-1': MEMBER,
  'user-2': OF_NO_TEAM,
  'user-3': null,
  'user-4': null,
};

// The member each user is in each tenant a route names.
const IN_A_TENANT: Record<TenantName, Record<UserName, CurrentMember | null>> = {
  'organization-1': IN_THEIR_ORGANIZATION,
  'personal-4': { 'user-1': null, 'user-2': null, 'user-3': null, 'user-4': ALONE },
  nobody: { 'user-1': null, 'user-2': null, 'user-3': null, 'user-4': null },
};

// An identity adapter that signs in the user its token names, and refuses anyone else.
class TokenIdentity extends Identity {
  readonly asked: IdentityRequest[] = [];

  async prepare(): Promise<void> {}

  async currentUser(request: IdentityRequest): Promise<SignedInUser> {
    this.asked.push(request);
    if (!request.authorization) {
      throw new NotSignedIn();
    }
    return { userId: request.authorization };
  }
}

// The entitlements every member of these tests holds, read with their member (D185).
const ONLINE: Entitlement[] = ['online'];

const accessOf = (member: CurrentMember | null): MemberAccess | null =>
  member && { member, entitlements: ONLINE };

const members = {
  accessOf: (userId: UserName, tenantId: TenantName | undefined) =>
    Promise.resolve(
      accessOf(
        tenantId === undefined ? IN_THEIR_ORGANIZATION[userId] : IN_A_TENANT[tenantId][userId],
      ),
    ),
} as unknown as MembersService;

class WorkController {
  list(): void {}
}

@WithoutTeam()
class ActorsController {
  list(): void {}
}

@WithoutTeam()
@OrganizationOnly()
class TeamsController {
  list(): void {}
}

class InvitationsController {
  @SignedInAsUser()
  accept(): void {}
}

@SignedInByToken()
class RunnerController {
  events(): void {}
}

type Held = {
  headers: Record<string, string>;
  params: Partial<Record<'tenantId', TenantName>>;
} & MemberHolder;

interface Route {
  controller: object;
  handler: () => void;
}

const contextOf = (route: Route, request: Held) =>
  ({
    getClass: () => route.controller,
    getHandler: () => route.handler,
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

const WORK = { controller: WorkController, handler: WorkController.prototype.list };
const ACTORS = { controller: ActorsController, handler: ActorsController.prototype.list };
const TEAMS = { controller: TeamsController, handler: TeamsController.prototype.list };
const ACCEPT = {
  controller: InvitationsController,
  handler: InvitationsController.prototype.accept,
};
const RUNNER = { controller: RunnerController, handler: RunnerController.prototype.events };

const guardOver = (identity: Identity) =>
  new MemberGuard(
    identity,
    members,
    new MemberAccessUtils(),
    new Reflector(),
    new IdentityRequestUtils(),
  );

// Whether the route admits the user — on its route of before, or in the tenant named —, or the code
// of its refusal.
const admits = (route: Route, userId: UserName, tenantId?: TenantName) =>
  guardOver(new TokenIdentity())
    .canActivate(
      contextOf(route, {
        headers: { authorization: userId },
        params: tenantId === undefined ? {} : { tenantId },
      }),
    )
    .catch((error: DomainError) => error.code);

const USERS: readonly UserName[] = ['user-1', 'user-2', 'user-3', 'user-4'];

describe('MemberGuard', () => {
  test('Given a route of the work, when a member of a team asks, then the request carries the user, the member and their entitlements, read with the member (D185)', async () => {
    const identity = new TokenIdentity();
    const held: Held = { headers: { authorization: 'user-1' }, params: {} };

    await expect(guardOver(identity).canActivate(contextOf(WORK, held))).resolves.toBe(true);

    expect(held.user).toEqual({ userId: 'user-1' });
    expect(held.member).toEqual(MEMBER);
    expect(held.entitlements).toEqual(ONLINE);
    expect(identity.asked).toEqual([{ authorization: 'user-1', cookie: undefined }]);
  });

  test('Given each level of route of before, when a member of a team, a member of no team, a person of no organization and a person alone ask, then each is admitted where D51 says, in their organization only', async () => {
    const answers = async (route: Route) =>
      Promise.all(USERS.map((userId) => admits(route, userId)));

    expect(await answers(WORK)).toEqual([true, 'NOT_IN_A_TEAM', 'NOT_A_MEMBER', 'NOT_A_MEMBER']);
    expect(await answers(TEAMS)).toEqual([true, true, 'NOT_A_MEMBER', 'NOT_A_MEMBER']);
    expect(await answers(ACCEPT)).toEqual([true, true, true, true]);
  });

  test("Given a person alone, when they call routes in their own tenant, then the work and the actors are theirs with no team, and an organization's people are refused NOT_AN_ORGANIZATION", async () => {
    expect(await admits(WORK, 'user-4', 'personal-4')).toBe(true);
    expect(await admits(ACTORS, 'user-4', 'personal-4')).toBe(true);
    expect(await admits(TEAMS, 'user-4', 'personal-4')).toBe('NOT_AN_ORGANIZATION');
  });

  test('Given a tenant in the URL, when a user who is no member of it calls any route there, then it is TENANT_NOT_FOUND, as a tenant that does not exist; a member of it is admitted as on the route of before', async () => {
    const answers = async (route: Route, tenantId: TenantName) =>
      Promise.all(USERS.map((userId) => admits(route, userId, tenantId)));

    expect(await answers(WORK, 'organization-1')).toEqual([
      true,
      'NOT_IN_A_TEAM',
      'TENANT_NOT_FOUND',
      'TENANT_NOT_FOUND',
    ]);
    expect(await answers(TEAMS, 'personal-4')).toEqual([
      'TENANT_NOT_FOUND',
      'TENANT_NOT_FOUND',
      'TENANT_NOT_FOUND',
      'NOT_AN_ORGANIZATION',
    ]);
    expect(await answers(WORK, 'nobody')).toEqual([
      'TENANT_NOT_FOUND',
      'TENANT_NOT_FOUND',
      'TENANT_NOT_FOUND',
      'TENANT_NOT_FOUND',
    ]);
  });

  test('Given a route of the dashboard, when nobody signed in asks, then it is refused NOT_SIGNED_IN', async () => {
    await expect(
      guardOver(new TokenIdentity()).canActivate(contextOf(ACCEPT, { headers: {}, params: {} })),
    ).rejects.toBeInstanceOf(NotSignedIn);
  });

  test('Given a route signed in by its own token, when it is called, then the identity is not asked', async () => {
    const identity = new TokenIdentity();
    const held: Held = { headers: {}, params: {} };

    await expect(guardOver(identity).canActivate(contextOf(RUNNER, held))).resolves.toBe(true);

    expect(identity.asked).toEqual([]);
    expect(held.member).toBeUndefined();
  });
});
