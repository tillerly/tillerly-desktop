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

// The member guard (MemberGuard) over a fake identity and fake members: who a route of the work, of
// the person or of a personal tenant admits (D51, D174), with the entitlements read with the member
// (D185); NOT_SIGNED_IN, NOT_A_MEMBER, TENANT_NOT_FOUND and NOT_AN_ORGANIZATION refused; and a
// route signed in by its own token left alone.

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

// The member each user is in each tenant a route names: user-3 is of none.
const IN_A_TENANT: Record<TenantName, Record<UserName, CurrentMember | null>> = {
  'organization-1': { 'user-1': MEMBER, 'user-2': OF_NO_TEAM, 'user-3': null, 'user-4': null },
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

// The members, as the guard asks them: the member a user is in the tenant named, each ask kept — a
// route outside a tenant asks none.
const membersAsked = (): { service: MembersService; asked: string[] } => {
  const asked: string[] = [];
  const service = {
    accessOf: (userId: UserName, tenantId: TenantName) => {
      asked.push(`${userId} in ${tenantId}`);
      return Promise.resolve(accessOf(IN_A_TENANT[tenantId][userId]));
    },
  } as unknown as MembersService;
  return { service, asked };
};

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

// The person's profile, outside a tenant (members/me.controller.ts).
@SignedInAsUser()
class MeController {
  me(): void {}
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
const ME = { controller: MeController, handler: MeController.prototype.me };
const RUNNER = { controller: RunnerController, handler: RunnerController.prototype.events };

const guardOver = (identity: Identity, members: MembersService = membersAsked().service) =>
  new MemberGuard(
    identity,
    members,
    new MemberAccessUtils(),
    new Reflector(),
    new IdentityRequestUtils(),
  );

// Whether the route admits the user — in the tenant named, or outside a tenant —, or the code of
// its refusal.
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
    const held: Held = {
      headers: { authorization: 'user-1' },
      params: { tenantId: 'organization-1' },
    };

    await expect(guardOver(identity).canActivate(contextOf(WORK, held))).resolves.toBe(true);

    expect(held.user).toEqual({ userId: 'user-1' });
    expect(held.member).toEqual(MEMBER);
    expect(held.entitlements).toEqual(ONLINE);
    expect(identity.asked).toEqual([{ authorization: 'user-1', cookie: undefined }]);
  });

  test('Given a route outside a tenant, when a member of a team, a member of no team, a person of no organization and a person alone ask, then no member is read: a route that needs one is refused NOT_A_MEMBER for each, and a route of the person admits each (D174)', async () => {
    const answers = async (route: Route) =>
      Promise.all(USERS.map((userId) => admits(route, userId)));

    expect(await answers(WORK)).toEqual(USERS.map(() => 'NOT_A_MEMBER'));
    expect(await answers(ACTORS)).toEqual(USERS.map(() => 'NOT_A_MEMBER'));
    expect(await answers(TEAMS)).toEqual(USERS.map(() => 'NOT_A_MEMBER'));
    expect(await answers(ME)).toEqual([true, true, true, true]);
    expect(await answers(ACCEPT)).toEqual([true, true, true, true]);
  });

  test('Given a route of the person (GET /api/me), when a member of an organization asks it outside a tenant, then it is admitted, the request carries the user and no member, and the members are never asked', async () => {
    const members = membersAsked();
    const held: Held = { headers: { authorization: 'user-1' }, params: {} };

    await expect(
      guardOver(new TokenIdentity(), members.service).canActivate(contextOf(ME, held)),
    ).resolves.toBe(true);

    expect(held.user).toEqual({ userId: 'user-1' });
    expect(held.member).toBeUndefined();
    expect(members.asked).toEqual([]);
  });

  test("Given a person alone, when they call routes in their own tenant, then the work and the actors are theirs with no team, and an organization's people are refused NOT_AN_ORGANIZATION", async () => {
    expect(await admits(WORK, 'user-4', 'personal-4')).toBe(true);
    expect(await admits(ACTORS, 'user-4', 'personal-4')).toBe(true);
    expect(await admits(TEAMS, 'user-4', 'personal-4')).toBe('NOT_AN_ORGANIZATION');
  });

  test('Given a tenant in the URL, when a user who is no member of it calls any route there, then it is TENANT_NOT_FOUND, as a tenant that does not exist; a member of it is admitted where D51 says', async () => {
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
