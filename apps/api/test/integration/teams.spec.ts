import {
  createPerson,
  createOrganization,
  personalMemberOf as memberOf,
  personalTenantOf as tenantOf,
} from './tenant-rows';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { CurrentMember } from '../../src/members/members.interface';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import {
  addUser,
  addMember,
  currentMember,
  migratedDatabase,
  tenancyOver,
  type TestDatabase,
  type TestTenancy,
} from './database';

// The teams and members of an organization on a migrated PostgreSQL database (D36, D38, D50): teams
// made and renamed (`TEAM_NAME_TAKEN`), a team's admin putting members in and out
// (`NOT_A_TEAM_ADMIN`), a member taken out and put back with both stays kept and two admins putting
// one in at once leaving one open row (D151), another organization's not found (D40); the members'
// roles, `LAST_ORGANIZATION_ADMIN`, who asks (D52) and who is in a team for the run planner (D51).
let db: TestDatabase;
let tenancy: TestTenancy;
// The development organization's admin, a member of no team, and an admin of another organization.
let developer: CurrentMember;
let bea: CurrentMember;
let stranger: CurrentMember;
let otherTeamId: string;

beforeAll(async () => {
  db = await migratedDatabase();
  tenancy = tenancyOver(db.prisma);
  developer = await currentMember(db.prisma, DEVELOPMENT_SEED.memberId);
  bea = await currentMember(db.prisma, await addMember(db.prisma, 'bea'));
  const other = await createOrganization(db.prisma, { name: 'Other' });
  const user = await createPerson(db.prisma, { email: 'stranger@example.com', name: 'Stranger' });
  const member = await db.prisma.member.create({
    data: { tenantId: other.id, tenantKind: 'organization', userId: user.id, role: 'admin' },
    select: { id: true },
  });
  stranger = await currentMember(db.prisma, member.id);
  otherTeamId = (await tenancy.teams.create(stranger, { name: 'Elsewhere' })).id;
}, 60_000);

afterAll(() => db.close());

// The member as they would be in these teams, every other fact of theirs kept.
const inTeams = (member: CurrentMember, teams: CurrentMember['teams']): CurrentMember => ({
  userId: member.userId,
  memberId: member.memberId,
  tenantId: member.tenantId,
  tenantKind: member.tenantKind,
  organizationRole: member.organizationRole,
  teams,
});

const personalTenantOf = (userId: string) => tenantOf(db.prisma, userId);
const personalMemberOf = (userId: string) => memberOf(db.prisma, userId);

describe('The teams of an organization (D50), on a migrated PostgreSQL database', () => {
  test('Given an organization admin, when they make and rename a team, then the organization lists it by name; a name the organization has is refused TEAM_NAME_TAKEN', async () => {
    const payments = await tenancy.teams.create(developer, { name: 'Payments' });

    expect(payments).toEqual({ id: expect.any(String), name: 'Payments', members: [] });
    await expect(tenancy.teams.create(developer, { name: 'Payments' })).rejects.toMatchObject({
      code: 'TEAM_NAME_TAKEN',
    });
    await expect(
      tenancy.teams.rename(developer, payments.id, { name: 'Development' }),
    ).rejects.toMatchObject({ code: 'TEAM_NAME_TAKEN' });
    expect(await tenancy.teams.rename(developer, payments.id, { name: 'Lending' })).toMatchObject({
      name: 'Lending',
    });
    expect((await tenancy.teams.list(developer)).map((team) => team.name)).toEqual([
      'Development',
      'Lending',
    ]);
    // another organization's name is free, and its team is not found
    await expect(tenancy.teams.create(stranger, { name: 'Lending' })).resolves.toMatchObject({
      name: 'Lending',
    });
    await expect(
      tenancy.teams.rename(developer, otherTeamId, { name: 'Mine' }),
    ).rejects.toMatchObject({ code: 'TEAM_NOT_FOUND' });
  });

  test("Given a team's admin, when they put a member in their team, give them a role and take them out, then the team lists them each time; a member who is no admin, or an admin of another team, is refused NOT_A_TEAM_ADMIN", async () => {
    const risk = await tenancy.teams.create(developer, { name: 'Risk' });
    const tea = await currentMember(db.prisma, await addMember(db.prisma, 'tea'));
    await tenancy.teams.setMember(developer, risk.id, tea.memberId, { role: 'admin' });
    const teaAdmin = await currentMember(db.prisma, tea.memberId);

    expect(
      await tenancy.teams.setMember(teaAdmin, risk.id, bea.memberId, { role: 'member' }),
    ).toEqual({
      id: risk.id,
      name: 'Risk',
      members: [
        { memberId: bea.memberId, name: 'bea', email: 'bea@example.com', role: 'member' },
        { memberId: tea.memberId, name: 'tea', email: 'tea@example.com', role: 'admin' },
      ],
    });
    const promoted = await tenancy.teams.setMember(teaAdmin, risk.id, bea.memberId, {
      role: 'admin',
    });
    expect(promoted.members.map((member) => member.role)).toEqual(['admin', 'admin']);

    const beaInRisk = await currentMember(db.prisma, bea.memberId);
    await expect(
      tenancy.teams.setMember(teaAdmin, DEVELOPMENT_SEED.teamId, bea.memberId, { role: 'member' }),
    ).rejects.toMatchObject({ code: 'NOT_A_TEAM_ADMIN' });
    expect(beaInRisk.teams).toEqual([{ teamId: risk.id, role: 'admin' }]);

    const removed = await tenancy.teams.removeMember(teaAdmin, risk.id, bea.memberId);
    expect(removed.members.map((member) => member.name)).toEqual(['tea']);
    await expect(tenancy.teams.removeMember(teaAdmin, risk.id, bea.memberId)).rejects.toMatchObject(
      { code: 'TEAM_MEMBER_NOT_FOUND' },
    );

    const plainMember = inTeams(teaAdmin, [{ teamId: risk.id, role: 'member' }]);
    await expect(
      tenancy.teams.setMember(plainMember, risk.id, bea.memberId, { role: 'member' }),
    ).rejects.toMatchObject({ code: 'NOT_A_TEAM_ADMIN' });
  });

  test('Given a member taken out of a team and put back, when the team is read, then it lists them once, and the team keeps both stays: the first closed, the second open (D151)', async () => {
    const audit = await tenancy.teams.create(developer, { name: 'Audit' });
    const una = await addMember(db.prisma, 'una');

    await tenancy.teams.setMember(developer, audit.id, una, { role: 'member' });
    await tenancy.teams.removeMember(developer, audit.id, una);
    const back = await tenancy.teams.setMember(developer, audit.id, una, { role: 'admin' });

    expect(back.members).toEqual([
      { memberId: una, name: 'una', email: 'una@example.com', role: 'admin' },
    ]);
    const stays = await db.prisma.teamMember.findMany({
      where: { teamId: audit.id, memberId: una },
      select: { role: true, joinedAt: true, leftAt: true },
      orderBy: { joinedAt: 'asc' },
    });
    expect(stays.map((stay) => ({ role: stay.role, left: stay.leftAt !== null }))).toEqual([
      { role: 'member', left: true },
      { role: 'admin', left: false },
    ]);
    expect((await currentMember(db.prisma, una)).teams).toEqual([
      { teamId: audit.id, role: 'admin' },
    ]);
    expect(await tenancy.members.list(developer)).toContainEqual(
      expect.objectContaining({ id: una, teams: [{ id: audit.id, name: 'Audit', role: 'admin' }] }),
    );
  });

  test('Given a member out of the team, when two admins put them in it at once, then both are answered and the team has one open row for them', async () => {
    const ledger = await tenancy.teams.create(developer, { name: 'Ledger' });
    const vic = await addMember(db.prisma, 'vic');

    const results = await Promise.allSettled([
      tenancy.teams.setMember(developer, ledger.id, vic, { role: 'member' }),
      tenancy.teams.setMember(developer, ledger.id, vic, { role: 'admin' }),
    ]);

    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled']);
    expect(
      await db.prisma.teamMember.count({
        where: { teamId: ledger.id, memberId: vic, leftAt: null },
      }),
    ).toBe(1);
  });

  test("Given another organization's team or member, when an organization admin manages a team with them, then each is not found (D40)", async () => {
    await expect(
      tenancy.teams.setMember(developer, otherTeamId, bea.memberId, { role: 'member' }),
    ).rejects.toMatchObject({ code: 'TEAM_NOT_FOUND' });
    await expect(
      tenancy.teams.setMember(developer, DEVELOPMENT_SEED.teamId, stranger.memberId, {
        role: 'member',
      }),
    ).rejects.toMatchObject({ code: 'MEMBER_NOT_FOUND' });
  });
});

describe('The members of an organization and their roles (D36, D38, D50)', () => {
  test("Given an organization admin, when they make a member admin and back, then the member's role follows; the last admin cannot step down (LAST_ORGANIZATION_ADMIN)", async () => {
    const cleo = await addMember(db.prisma, 'cleo');

    expect(await tenancy.members.setRole(developer, cleo, { role: 'admin' })).toMatchObject({
      id: cleo,
      role: 'admin',
    });
    expect(await tenancy.members.setRole(developer, cleo, { role: 'member' })).toMatchObject({
      role: 'member',
    });
    await expect(
      tenancy.members.setRole(developer, DEVELOPMENT_SEED.memberId, { role: 'member' }),
    ).rejects.toMatchObject({ code: 'LAST_ORGANIZATION_ADMIN' });
    expect((await currentMember(db.prisma, DEVELOPMENT_SEED.memberId)).organizationRole).toBe(
      'admin',
    );
    await expect(
      tenancy.members.setRole(developer, stranger.memberId, { role: 'member' }),
    ).rejects.toMatchObject({ code: 'MEMBER_NOT_FOUND' });
  });

  test("Given an organization, when its members are listed, then each comes with their role and teams, by name, and none of another organization's", async () => {
    const listed = await tenancy.members.list(developer);

    expect(listed.map((member) => member.email)).not.toContain('stranger@example.com');
    expect(listed.find((member) => member.id === DEVELOPMENT_SEED.memberId)).toEqual({
      id: DEVELOPMENT_SEED.memberId,
      name: 'developer@localhost',
      email: 'developer@localhost',
      role: 'admin',
      deactivated: false,
      teams: [{ id: DEVELOPMENT_SEED.teamId, name: 'Development', role: 'admin' }],
    });
    expect(listed.map((member) => member.name)).toEqual(listed.map((member) => member.name).sort());
  });

  test('Given a member and a person of no organization, when each asks who they are, then the member has their organization and teams, and the other has no member (D52)', async () => {
    expect(await tenancy.members.me({ userId: DEVELOPMENT_SEED.userId })).toEqual({
      user: {
        id: DEVELOPMENT_SEED.userId,
        name: 'developer@localhost',
        email: 'developer@localhost',
      },
      superAdmin: false,
      member: {
        id: DEVELOPMENT_SEED.memberId,
        organization: { id: DEVELOPMENT_SEED.organizationId, name: 'Development', role: 'admin' },
        teams: [{ id: DEVELOPMENT_SEED.teamId, name: 'Development', role: 'admin' }],
      },
      // Their own tenant first, then their organization.
      tenants: [
        {
          id: await personalTenantOf(DEVELOPMENT_SEED.userId),
          memberId: await personalMemberOf(DEVELOPMENT_SEED.userId),
          kind: 'personal',
          name: null,
          role: null,
        },
        {
          id: DEVELOPMENT_SEED.organizationId,
          memberId: DEVELOPMENT_SEED.memberId,
          kind: 'organization',
          name: 'Development',
          role: 'admin',
        },
      ],
      entitlements: ['online'],
    });
    const newcomer = await addUser(db.prisma, 'newcomer@example.com');
    expect(await tenancy.members.me({ userId: newcomer })).toEqual({
      user: { id: newcomer, name: 'newcomer@example.com', email: 'newcomer@example.com' },
      superAdmin: false,
      member: null,
      tenants: [
        {
          id: await personalTenantOf(newcomer),
          memberId: await personalMemberOf(newcomer),
          kind: 'personal',
          name: null,
          role: null,
        },
      ],
      entitlements: ['online'],
    });
    await expect(tenancy.members.me({ userId: 'gone' })).rejects.toMatchObject({
      code: 'NOT_SIGNED_IN',
    });
  });

  test('Given a member in a team and one in none, when the run planner asks, then only the first is in a team (D51)', async () => {
    expect(await tenancy.members.teamRuleHolds(developer)).toBe(true);
    const dana = await currentMember(db.prisma, await addMember(db.prisma, 'dana'));
    expect(await tenancy.members.teamRuleHolds(dana)).toBe(false);
  });

  test('Given a person in their own tenant, which has no team, when the run planner asks, then the team rule lets them run sessions: it is an organization’s (D51)', async () => {
    const person = await addUser(db.prisma, 'alone@example.com');

    expect(
      await tenancy.members.teamRuleHolds({
        tenantId: await personalTenantOf(person),
        memberId: await personalMemberOf(person),
      }),
    ).toBe(true);
  });
});
