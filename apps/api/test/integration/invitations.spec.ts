import { BROWSER_SIGN_IN } from '../../src/sign-ins/sign-ins.constants';
import { createPerson, createOrganization } from './tenant-rows';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { CryptoService } from '../../src/common/crypto.service';
import { SecretBoxUtils } from '../../src/common/utils/secret-box.utils';
import { InvitationMapper } from '../../src/invitations/invitation.mapper';
import { InvitationsService } from '../../src/invitations/invitations.service';
import {
  createInvitationBodySchema,
  joinInvitationBodySchema,
} from '../../src/invitations/invitations.validators';
import { PrismaInvitationRepository } from '../../src/invitations/prisma/prisma-invitation.repository';
import { InvitationRulesUtils } from '../../src/invitations/utils/invitation-rules.utils';
import { InvitationTokenUtils } from '../../src/invitations/utils/invitation-token.utils';
import type { CurrentMember } from '../../src/members/members.interface';
import type { ConnectorsService } from '../../src/connectors/connectors.service';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { MembersService } from '../../src/members/members.service';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { TeamsService } from '../../src/teams/teams.service';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import {
  usersOver,
  signInsOver,
  addUser,
  addMember,
  currentMember,
  migratedDatabase,
  tenancyOver,
  type TestDatabase,
  cookieRequest,
  entitlementsOver,
} from './database';
import { TEST_TOKEN_KEY, testSecretTokens } from '../common/test-config';
import { MemberRolesUtils } from '../../src/members/utils/member-roles.utils';

// The invitations on a migrated PostgreSQL database: who invites whom (D37, D42) and the refusals —
// `INVITEE_ROLE_KEPT`, `ALREADY_A_MEMBER`, `ALREADY_INVITED` —; who sees an invitation, copies its
// link and revokes it (D43); accepting one, into a team or an organization, the refusals, one
// accepted twice at once, a team that cannot be joined writing nothing, and a joiner given at once
// the connectors every member has; a link's offer read before signing in, joining with a name and a
// password, `ACCOUNT_EXISTS`, `PASSWORD_IS_EMAIL`, and two joins of one link at once (D115).
let db: TestDatabase;
let invitations: InvitationsService;
let members: MembersService;
const tokens = new InvitationTokenUtils(testSecretTokens());

// The people of the tests, as the member guard would hand them on.
let developer: CurrentMember; // admin of the organization and of its Development team
let teamAdmin: CurrentMember; // a member of the organization, admin of the Payments team
let bea: CurrentMember; // a member of the organization, in no team
let stranger: CurrentMember; // the admin of another organization
let paymentsId: string;
let otherTeamId: string;

let transactions: PrismaTransactions;

// Who was given the defaults of a member by the connectors.
const welcomed = { connectors: [] as OwnerRef[] };
const connectorDefaults = {
  welcome: (owners: readonly OwnerRef[]) => {
    welcomed.connectors = welcomed.connectors.concat(owners);
    return Promise.resolve();
  },
} as unknown as ConnectorsService;

const current = (memberId: string) => currentMember(db.prisma, memberId);

// The service over the real repositories, all joining one transaction, and the teams given.
const invitationsWith = (teams: TeamsService) =>
  new InvitationsService(
    new PrismaInvitationRepository(
      db.prisma,
      new InvitationMapper(),
      new PrismaErrorsUtils(),
      transactions,
    ),
    new InvitationRulesUtils(new MemberRolesUtils()),
    tokens,
    new CryptoService(db.config, new SecretBoxUtils()),
    members,
    teams,
    usersOver(db.prisma, transactions),
    new InvitationMapper(),
    transactions,
    tenancyOver(db.prisma, transactions).people,
    connectorDefaults,
    signInsOver(db),
    entitlementsOver(db.prisma, transactions),
    db.config,
  );

const team = async (organizationId: string, name: string) =>
  (await db.prisma.team.create({ data: { organizationId, name }, select: { id: true } })).id;

// The token of a link: what follows the #.
const tokenOf = (url: string) => url.split('#')[1] ?? '';

// An invitation as the route makes it: its body read by the contract's schema first.
const invite = (inviter: CurrentMember, body: Record<string, string | undefined>) =>
  invitations.invite(inviter, createInvitationBodySchema.parse(body));

beforeAll(async () => {
  db = await migratedDatabase();
  transactions = new PrismaTransactions(
    db.prisma,
    new PrismaErrorsUtils(),
    new TransactionPauseUtils(),
  );
  members = tenancyOver(db.prisma, transactions).members;
  invitations = invitationsWith(tenancyOver(db.prisma, transactions).teams);
  developer = await current(DEVELOPMENT_SEED.memberId);
  paymentsId = await team(DEVELOPMENT_SEED.organizationId, 'Payments');
  const teamAdminId = await addMember(db.prisma, 'tea');
  await db.prisma.teamMember.create({
    data: { teamId: paymentsId, memberId: teamAdminId, role: 'admin' },
  });
  teamAdmin = await current(teamAdminId);
  bea = await current(await addMember(db.prisma, 'bea'));
  const other = await createOrganization(db.prisma, { name: 'Other' });
  otherTeamId = await team(other.id, 'Elsewhere');
  const strangerUser = await createPerson(db.prisma, {
    email: 'stranger@example.com',
    name: 'Stranger',
  });
  stranger = await current(
    (
      await db.prisma.member.create({
        data: {
          tenantId: other.id,
          tenantKind: 'organization',
          userId: strangerUser.id,
          role: 'admin',
        },
        select: { id: true },
      })
    ).id,
  );
}, 60_000);

afterAll(() => db.close());

describe('Who invites whom (D37, D42), on a migrated PostgreSQL database', () => {
  test('Given an organization admin, when they invite into the organization and one of its teams, then the invitation is written with its link, whose token is stored only sealed and hashed', async () => {
    const { invitation, url } = await invite(developer, {
      email: '  New.Person@Example.com ',
      organizationRole: 'member',
      teamId: paymentsId,
      teamRole: 'member',
    });

    expect(invitation).toMatchObject({
      email: 'new.person@example.com',
      organizationRole: 'member',
      team: { id: paymentsId, name: 'Payments', role: 'member' },
      invitedBy: { id: DEVELOPMENT_SEED.userId },
    });
    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:5173\/join#[\w-]{43}$/);
    const stored = await db.prisma.invitation.findUniqueOrThrow({
      where: { id: invitation.id },
      select: { tokenHash: true, tokenEncrypted: true, expiresAt: true },
    });
    expect(stored.tokenHash).toBe(tokens.hashOf(tokenOf(url), TEST_TOKEN_KEY));
    expect(stored.tokenEncrypted).not.toContain(tokenOf(url));
    expect(stored.expiresAt.getTime() - Date.now()).toBeGreaterThan(6.9 * 24 * 3600 * 1000);
  });

  test('Given a team admin, when they invite into their team as a member of the organization, then it is written; as an admin of the organization, into another team, or into none, it is refused', async () => {
    await expect(
      invite(teamAdmin, {
        email: 'joiner@example.com',
        organizationRole: 'member',
        teamId: paymentsId,
        teamRole: 'admin',
      }),
    ).resolves.toMatchObject({ invitation: { team: { id: paymentsId, role: 'admin' } } });

    for (const body of [
      {
        email: 'a@example.com',
        organizationRole: 'admin',
        teamId: paymentsId,
        teamRole: 'member',
      },
      {
        email: 'b@example.com',
        organizationRole: 'member',
        teamId: DEVELOPMENT_SEED.teamId,
        teamRole: 'member',
      },
      { email: 'c@example.com', organizationRole: 'member' },
    ]) {
      await expect(invite(teamAdmin, body)).rejects.toMatchObject({
        code: 'NOT_ALLOWED_TO_INVITE',
      });
    }
  });

  test('Given an admin of the organization in no team of a team admin, when that team admin invites them into their team, then it is written as the admin they are, seen by its inviter; as a member it is refused INVITEE_ROLE_KEPT', async () => {
    await expect(
      invite(teamAdmin, {
        email: 'developer@localhost',
        organizationRole: 'member',
        teamId: paymentsId,
        teamRole: 'member',
      }),
    ).rejects.toMatchObject({ code: 'INVITEE_ROLE_KEPT' });

    const { invitation, url } = await invite(teamAdmin, {
      email: 'developer@localhost',
      organizationRole: 'admin',
      teamId: paymentsId,
      teamRole: 'member',
    });

    expect(invitation).toMatchObject({ organizationRole: 'admin', team: { id: paymentsId } });
    expect(await invitations.link(teamAdmin, invitation.id)).toEqual({ url });
    await invitations.revoke(teamAdmin, invitation.id);
  });

  test('Given a member who administers nothing, when they invite, then it is refused; given a team of another organization, then it is not found', async () => {
    await expect(
      invite(bea, { email: 'd@example.com', organizationRole: 'member' }),
    ).rejects.toMatchObject({ code: 'NOT_ALLOWED_TO_INVITE' });
    await expect(
      invite(developer, {
        email: 'e@example.com',
        organizationRole: 'member',
        teamId: otherTeamId,
        teamRole: 'member',
      }),
    ).rejects.toMatchObject({ code: 'TEAM_NOT_FOUND' });
  });

  test('Given a member of the organization, when they are invited into it, then it is refused ALREADY_A_MEMBER; into a team they are not in, it is written', async () => {
    await expect(
      invite(developer, { email: 'bea@example.com', organizationRole: 'member' }),
    ).rejects.toMatchObject({ code: 'ALREADY_A_MEMBER' });
    const intoTeam = await invite(developer, {
      email: 'bea@example.com',
      organizationRole: 'member',
      teamId: paymentsId,
      teamRole: 'member',
    });
    expect(intoTeam.invitation.email).toBe('bea@example.com');
    await invitations.revoke(developer, intoTeam.invitation.id);
  });

  test('Given a member of the organization, when they are invited into a team with another role in the organization, then it is refused INVITEE_ROLE_KEPT: acceptance would keep theirs', async () => {
    await expect(
      invite(developer, {
        email: 'bea@example.com',
        organizationRole: 'admin',
        teamId: paymentsId,
        teamRole: 'member',
      }),
    ).rejects.toMatchObject({ code: 'INVITEE_ROLE_KEPT' });
  });

  test('Given an open invitation for an email, when it is invited again, then it is refused ALREADY_INVITED; once revoked, a new one is written', async () => {
    const first = await invite(developer, {
      email: 'twice@example.com',
      organizationRole: 'member',
    });

    await expect(
      invite(developer, { email: 'Twice@example.com', organizationRole: 'admin' }),
    ).rejects.toMatchObject({ code: 'ALREADY_INVITED' });
    await invitations.revoke(developer, first.invitation.id);
    await expect(
      invite(developer, { email: 'twice@example.com', organizationRole: 'admin' }),
    ).resolves.toMatchObject({ invitation: { organizationRole: 'admin' } });
  });
  test('Given an open invitation a team admin may not see, when they invite its email into their team, then it is refused ALREADY_INVITED, saying an organization admin can revoke it; the inviter of the open one is told to copy or revoke it', async () => {
    const open = await invite(developer, {
      email: 'unseen@example.com',
      organizationRole: 'member',
    });

    await expect(
      invite(teamAdmin, {
        email: 'unseen@example.com',
        organizationRole: 'member',
        teamId: paymentsId,
        teamRole: 'member',
      }),
    ).rejects.toMatchObject({
      code: 'ALREADY_INVITED',
      message: expect.stringContaining('an admin of the organization can revoke it'),
    });
    await expect(
      invite(developer, { email: 'unseen@example.com', organizationRole: 'member' }),
    ).rejects.toMatchObject({
      code: 'ALREADY_INVITED',
      message: expect.stringContaining('copy its link, or revoke it first'),
    });
    await invitations.revoke(developer, open.invitation.id);
  });
});

describe('Who sees an invitation, copies its link and revokes it (D43)', () => {
  test('Given invitations of the organization, when each lists them, then an organization admin sees them all, a team admin their team’s, a member none, another organization none', async () => {
    const made = await invite(developer, {
      email: 'listed@example.com',
      organizationRole: 'member',
      teamId: DEVELOPMENT_SEED.teamId,
      teamRole: 'member',
    });

    const ids = async (viewer: CurrentMember) =>
      (await invitations.list(viewer)).map((invitation) => invitation.id);
    expect(await ids(developer)).toContain(made.invitation.id);
    expect(await ids(teamAdmin)).not.toContain(made.invitation.id);
    expect((await invitations.list(teamAdmin)).every((i) => i.team?.id === paymentsId)).toBe(true);
    expect(await ids(bea)).toEqual([]);
    expect(await ids(stranger)).toEqual([]);
  });

  test('Given an open invitation, when its link is read again, then it is the link it was made with, for whoever may see it; the others, and another organization, find nothing, and cannot revoke it', async () => {
    const { invitation, url } = await invite(teamAdmin, {
      email: 'copy@example.com',
      organizationRole: 'member',
      teamId: paymentsId,
      teamRole: 'member',
    });

    expect(await invitations.link(teamAdmin, invitation.id)).toEqual({ url });
    expect(await invitations.link(developer, invitation.id)).toEqual({ url });
    for (const viewer of [bea, stranger]) {
      await expect(invitations.link(viewer, invitation.id)).rejects.toMatchObject({
        code: 'INVITATION_NOT_FOUND',
      });
      await expect(invitations.revoke(viewer, invitation.id)).rejects.toMatchObject({
        code: 'INVITATION_NOT_FOUND',
      });
    }
    expect(await invitations.link(teamAdmin, invitation.id)).toEqual({ url });
  });

  test("Given an invitation into a team that makes an admin of the organization, when the team's admin looks for it, then they do not see it, nor copy its link, nor revoke it", async () => {
    const { invitation } = await invite(developer, {
      email: 'future.admin@example.com',
      organizationRole: 'admin',
      teamId: paymentsId,
      teamRole: 'member',
    });

    expect((await invitations.list(teamAdmin)).map((listed) => listed.id)).not.toContain(
      invitation.id,
    );
    await expect(invitations.link(teamAdmin, invitation.id)).rejects.toMatchObject({
      code: 'INVITATION_NOT_FOUND',
    });
    await expect(invitations.revoke(teamAdmin, invitation.id)).rejects.toMatchObject({
      code: 'INVITATION_NOT_FOUND',
    });
    await invitations.revoke(developer, invitation.id);
  });
});

describe('Accepting an invitation (D42)', () => {
  test('Given an invitation into a team for a member of the organization, when they accept it, then they join the team with its role and keep their role in the organization; its link is then not found', async () => {
    const { invitation, url } = await invite(developer, {
      email: 'bea@example.com',
      organizationRole: 'member',
      teamId: DEVELOPMENT_SEED.teamId,
      teamRole: 'admin',
    });

    expect(await invitations.accept(bea, { token: tokenOf(url) })).toEqual({
      organizationId: DEVELOPMENT_SEED.organizationId,
      teamId: DEVELOPMENT_SEED.teamId,
    });
    expect(await current(bea.memberId)).toMatchObject({
      organizationRole: 'member',
      teams: [{ teamId: DEVELOPMENT_SEED.teamId, role: 'admin' }],
    });
    await expect(invitations.link(developer, invitation.id)).rejects.toMatchObject({
      code: 'INVITATION_NOT_FOUND',
    });
  });

  test('Given a person of no organization yet, signed in before they joined (D115), when they accept an invitation into a team, then they are a member of its organization and team, and nothing else is asked of them', async () => {
    const userId = await addUser(db.prisma, 'ezra@example.com');
    const { url } = await invite(developer, {
      email: 'ezra@example.com',
      organizationRole: 'member',
      teamId: DEVELOPMENT_SEED.teamId,
      teamRole: 'member',
    });

    expect(await members.currentOfUser(userId)).toBeNull();
    await invitations.accept({ userId }, { token: tokenOf(url) });

    expect(await members.currentOfUser(userId)).toMatchObject({
      tenantId: DEVELOPMENT_SEED.organizationId,
      organizationRole: 'member',
      teams: [{ teamId: DEVELOPMENT_SEED.teamId, role: 'member' }],
    });
  });

  test('Given a user who holds no online, when they accept an invitation, then the acceptance gives it (D185); a user online already keeps it as first given', async () => {
    const userId = await addUser(db.prisma, 'iris@example.com');
    await db.prisma.userEntitlement.deleteMany({ where: { userId } });
    const heldBy = () =>
      db.prisma.userEntitlement.findMany({
        where: { userId },
        select: { entitlement: true, givenBy: true },
      });
    const { url } = await invite(developer, {
      email: 'iris@example.com',
      organizationRole: 'member',
      teamId: DEVELOPMENT_SEED.teamId,
      teamRole: 'member',
    });

    await invitations.accept({ userId }, { token: tokenOf(url) });

    expect(await heldBy()).toEqual([{ entitlement: 'online', givenBy: 'invitation' }]);
    const online = await addUser(db.prisma, 'jude@example.com');
    const second = await invite(developer, {
      email: 'jude@example.com',
      organizationRole: 'member',
      teamId: DEVELOPMENT_SEED.teamId,
      teamRole: 'member',
    });
    await invitations.accept({ userId: online }, { token: tokenOf(second.url) });
    expect(
      await db.prisma.userEntitlement.findMany({
        where: { userId: online },
        select: { entitlement: true, givenBy: true },
      }),
    ).toEqual([{ entitlement: 'online', givenBy: 'registration' }]);
  });

  test('Given an invitation into another organization, when a person of no organization it names accepts it, then they become its member with its role, and are given at once the connectors every member has', async () => {
    const userId = await addUser(db.prisma, 'dora@example.com');
    const { url } = await invite(stranger, {
      email: 'dora@example.com',
      organizationRole: 'member',
      teamId: otherTeamId,
      teamRole: 'member',
    });

    await invitations.accept({ userId }, { token: tokenOf(url) });

    const joined = await db.prisma.member.findFirstOrThrow({
      where: { tenantId: stranger.tenantId, userId },
      select: { id: true },
    });
    const owner = { tenantId: stranger.tenantId, memberId: joined.id };
    expect(welcomed.connectors).toContainEqual(owner);
    expect(
      await db.prisma.member.findFirstOrThrow({
        where: { tenantId: stranger.tenantId, userId },
        select: { role: true, teams: { select: { teamId: true, role: true } } },
      }),
    ).toEqual({ role: 'member', teams: [{ teamId: otherTeamId, role: 'member' }] });
  });

  test('Given a member of one organization, when they accept an invitation of another, then it is refused ALREADY_IN_AN_ORGANIZATION: nothing is joined, and the invitation stays open', async () => {
    const { invitation, url } = await invite(stranger, {
      email: 'developer@localhost',
      organizationRole: 'member',
    });

    await expect(invitations.accept(developer, { token: tokenOf(url) })).rejects.toMatchObject({
      code: 'ALREADY_IN_AN_ORGANIZATION',
    });

    expect(
      await db.prisma.member.count({
        where: { tenantId: stranger.tenantId, userId: DEVELOPMENT_SEED.userId },
      }),
    ).toBe(0);
    expect(
      await db.prisma.invitation.findUniqueOrThrow({
        where: { id: invitation.id },
        select: { acceptedAt: true },
      }),
    ).toEqual({ acceptedAt: null });
  });

  test('Given an invitation, when another user, an unknown token, a second acceptance, a revoked or an expired one is tried, then each is refused with its code and nothing is joined', async () => {
    const inviteBea = (email: string) =>
      invite(developer, {
        email,
        organizationRole: 'member',
        teamId: paymentsId,
        teamRole: 'member',
      });
    const forSomeoneElse = await inviteBea('someone@example.com');
    await expect(
      invitations.accept(bea, { token: tokenOf(forSomeoneElse.url) }),
    ).rejects.toMatchObject({
      code: 'INVITATION_NOT_YOURS',
    });
    await expect(invitations.accept(bea, { token: 'nope' })).rejects.toMatchObject({
      code: 'INVITATION_NOT_FOUND',
    });

    const revoked = await inviteBea('bea@example.com');
    await invitations.revoke(developer, revoked.invitation.id);
    await expect(invitations.accept(bea, { token: tokenOf(revoked.url) })).rejects.toMatchObject({
      code: 'INVITATION_NOT_OPEN',
    });

    const expired = await inviteBea('bea@example.com');
    await db.prisma.invitation.update({
      where: { id: expired.invitation.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await expect(invitations.accept(bea, { token: tokenOf(expired.url) })).rejects.toMatchObject({
      code: 'INVITATION_NOT_OPEN',
    });
    expect((await current(bea.memberId)).teams.map((t) => t.teamId)).not.toContain(paymentsId);

    // the expired one gives way to a new invitation for the same email
    await expect(inviteBea('bea@example.com')).resolves.toMatchObject({
      invitation: { email: 'bea@example.com' },
    });
    expect(
      await db.prisma.invitation.findUniqueOrThrow({
        where: { id: expired.invitation.id },
        select: { revokedAt: true },
      }),
    ).not.toEqual({ revokedAt: null });
  });

  test('Given one invitation accepted twice at once, when both run, then one joins and the other is refused INVITATION_NOT_OPEN', async () => {
    const newcomer = await current(await addMember(db.prisma, 'cleo'));
    const { url } = await invite(developer, {
      email: 'cleo@example.com',
      organizationRole: 'member',
      teamId: paymentsId,
      teamRole: 'member',
    });

    const outcomes = await Promise.allSettled([
      invitations.accept(newcomer, { token: tokenOf(url) }),
      invitations.accept(newcomer, { token: tokenOf(url) }),
    ]);

    expect(outcomes.map((outcome) => outcome.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(outcomes.find((outcome) => outcome.status === 'rejected')).toMatchObject({
      reason: { code: 'INVITATION_NOT_OPEN' },
    });
    expect(
      await db.prisma.teamMember.count({
        where: { teamId: paymentsId, memberId: newcomer.memberId },
      }),
    ).toBe(1);
  });

  test('Given an invitation into a team, when the team cannot be joined, then nothing is written: the invitation stays open and the person is no member', async () => {
    // A person of no organization yet: a member of one is refused another (D62).
    const dana = {
      userId: await addUser(db.prisma, 'dana@example.com'),
    };
    const { url } = await invite(stranger, {
      email: 'dana@example.com',
      organizationRole: 'member',
      teamId: otherTeamId,
      teamRole: 'member',
    });
    const failingTeams = tenancyOver(db.prisma, transactions).teams;
    failingTeams.ensureMember = () => Promise.reject(new Error('the team is unreachable'));

    await expect(
      invitationsWith(failingTeams).accept(dana, { token: tokenOf(url) }),
    ).rejects.toThrow('the team is unreachable');

    expect(
      await db.prisma.member.count({
        where: { tenantId: stranger.tenantId, userId: dana.userId },
      }),
    ).toBe(0);
    await expect(invitations.accept(dana, { token: tokenOf(url) })).resolves.toEqual({
      organizationId: stranger.tenantId,
      teamId: otherTeamId,
    });
  });
});

describe("An invitation's link before signing in (D115), on a migrated PostgreSQL database", () => {
  const PASSWORD = 'a password of my own';

  test('Given an open invitation into a team, when its link is read, then it tells the organization, the team, the roles and the email, and that the email has no account', async () => {
    const { url } = await invite(developer, {
      email: 'lena@example.com',
      organizationRole: 'member',
      teamId: paymentsId,
      teamRole: 'admin',
    });

    expect(await invitations.lookup({ token: tokenOf(url) })).toEqual({
      organizationName: 'Development',
      organizationRole: 'member',
      teamName: 'Payments',
      teamRole: 'admin',
      email: 'lena@example.com',
      hasAccount: false,
    });
  });

  test('Given an invitation of an email that has an account, when its link is read, then it says so: the person signs in to accept', async () => {
    await addUser(db.prisma, 'milo@example.com');
    const { url } = await invite(developer, {
      email: 'milo@example.com',
      organizationRole: 'member',
    });

    expect(await invitations.lookup({ token: tokenOf(url) })).toMatchObject({
      teamName: null,
      teamRole: null,
      hasAccount: true,
    });
  });

  test.each([
    ['revoked', 'INVITATION_NOT_OPEN'],
    ['unknown', 'INVITATION_NOT_FOUND'],
  ])(
    'Given an invitation %s, when its link is read or joined, then it is refused',
    async (state, code) => {
      const { invitation, url } = await invite(developer, {
        email: `${state}-link@example.com`,
        organizationRole: 'member',
      });
      await invitations.revoke(developer, invitation.id);
      const token = { revoked: tokenOf(url), unknown: 'no-such-token' }[state] ?? '';

      await expect(invitations.lookup({ token })).rejects.toMatchObject({ code });
      await expect(
        invitations.join({ token, name: 'Nobody', password: PASSWORD }, BROWSER_SIGN_IN),
      ).rejects.toMatchObject({ code });
    },
  );

  test("Given a person with no account, when they join with their name and a password, then in one go they are a user of the invitation's email, a member of its organization and team, and signed in; and they sign in with that password later", async () => {
    const { url } = await invite(developer, {
      email: 'nora@example.com',
      organizationRole: 'member',
      teamId: paymentsId,
      teamRole: 'member',
    });

    const { accepted, signIn } = await invitations.join(
      joinInvitationBodySchema.parse({
        token: tokenOf(url),
        name: '  Nora Ricci ',
        password: PASSWORD,
      }),
      BROWSER_SIGN_IN,
    );

    expect(accepted).toEqual({
      organizationId: DEVELOPMENT_SEED.organizationId,
      teamId: paymentsId,
    });
    const { userId } = await signInsOver(db).userOf(
      cookieRequest(`tillerly_sign_in=${signIn.token}`),
    );
    expect(
      await db.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { name: true, email: true, subject: true },
      }),
    ).toEqual({
      name: 'Nora Ricci',
      email: 'nora@example.com',
      subject: null,
    });
    expect(await members.currentOfUser(userId)).toMatchObject({
      organizationRole: 'member',
      teams: [{ teamId: paymentsId, role: 'member' }],
    });
    // Online, given by the invitation (D185).
    expect(
      await db.prisma.userEntitlement.findMany({
        where: { userId },
        select: { entitlement: true, givenBy: true },
      }),
    ).toEqual([{ entitlement: 'online', givenBy: 'invitation' }]);
    expect(welcomed.connectors).toContainEqual({
      tenantId: DEVELOPMENT_SEED.organizationId,
      memberId: expect.any(String),
    });
    // Their own tenant's member is welcomed with it: its connectors at once, not at the next start.
    expect(welcomed.connectors).toContainEqual(
      await members.personalTenantOf(userId).then((tenant) => ({
        tenantId: tenant?.tenantId,
        memberId: expect.any(String),
      })),
    );
    await expect(
      signInsOver(db).signIn(
        { email: 'nora@example.com', password: PASSWORD },
        '203.0.113.9',
        BROWSER_SIGN_IN,
      ),
    ).resolves.toMatchObject({
      token: expect.any(String),
    });
    await expect(invitations.lookup({ token: tokenOf(url) })).rejects.toMatchObject({
      code: 'INVITATION_NOT_OPEN',
    });
  });

  test('Given an invitation of an email that has an account, when someone joins with its link, then they are refused ACCOUNT_EXISTS and nothing is written: the invitation stays open', async () => {
    const existing = await addUser(db.prisma, 'otto@example.com');
    const { url } = await invite(developer, {
      email: 'otto@example.com',
      organizationRole: 'member',
    });

    await expect(
      invitations.join({ token: tokenOf(url), name: 'Otto', password: PASSWORD }, BROWSER_SIGN_IN),
    ).rejects.toMatchObject({ code: 'ACCOUNT_EXISTS' });

    expect(await members.currentOfUser(existing)).toBeNull();
    expect(await db.prisma.user.count({ where: { email: 'otto@example.com' } })).toBe(1);
    expect(await invitations.lookup({ token: tokenOf(url) })).toMatchObject({ hasAccount: true });
  });

  test('Given a password that is the email of the invitation, when the person joins with it, then it is refused PASSWORD_IS_EMAIL and nothing is written', async () => {
    const { url } = await invite(developer, {
      email: 'pia.long@example.com',
      organizationRole: 'member',
    });

    await expect(
      invitations.join(
        { token: tokenOf(url), name: 'Pia', password: 'Pia.Long@example.com' },
        BROWSER_SIGN_IN,
      ),
    ).rejects.toMatchObject({ code: 'PASSWORD_IS_EMAIL' });
    expect(await db.prisma.user.count({ where: { email: 'pia.long@example.com' } })).toBe(0);
  });

  test('Given one invitation, when two people join with its link at once, then one joins and the other is refused: one user, one member, one sign-in', async () => {
    const { url } = await invite(developer, {
      email: 'quinn@example.com',
      organizationRole: 'member',
    });

    const results = await Promise.allSettled([
      invitations.join({ token: tokenOf(url), name: 'Quinn', password: PASSWORD }, BROWSER_SIGN_IN),
      invitations.join(
        {
          token: tokenOf(url),
          name: 'Quinn',
          password: 'another password of mine',
        },
        BROWSER_SIGN_IN,
      ),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((result) => result.status === 'rejected')).toMatchObject({
      reason: { code: expect.stringMatching(/^(ACCOUNT_EXISTS|INVITATION_NOT_OPEN)$/) },
    });
    const user = await db.prisma.user.findUniqueOrThrow({
      where: { email: 'quinn@example.com' },
      select: { id: true },
    });
    // One member of the organization, and their own tenant's.
    expect(
      await db.prisma.member.groupBy({
        by: ['tenantKind'],
        where: { userId: user.id },
        _count: { _all: true },
        orderBy: { tenantKind: 'asc' },
      }),
    ).toEqual([
      { tenantKind: 'personal', _count: { _all: 1 } },
      { tenantKind: 'organization', _count: { _all: 1 } },
    ]);
    expect(await db.prisma.signIn.count({ where: { userId: user.id } })).toBe(1);
  });
});
