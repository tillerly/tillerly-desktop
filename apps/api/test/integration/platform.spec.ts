import { createPerson } from './tenant-rows';
import { Logger } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { CryptoService } from '../../src/common/crypto.service';
import type { TenantSettingsService } from '../../src/tenant-settings/tenant-settings.service';
import { SecretBoxUtils } from '../../src/common/utils/secret-box.utils';
import type { ConnectorsService } from '../../src/connectors/connectors.service';
import { InvitationMapper } from '../../src/invitations/invitation.mapper';
import { InvitationsService } from '../../src/invitations/invitations.service';
import { createInvitationBodySchema } from '../../src/invitations/invitations.validators';
import { platformInvitationBodySchema } from '../../src/invitations/platform-invitations.validators';
import { PrismaInvitationRepository } from '../../src/invitations/prisma/prisma-invitation.repository';
import { InvitationRulesUtils } from '../../src/invitations/utils/invitation-rules.utils';
import { InvitationTokenUtils } from '../../src/invitations/utils/invitation-token.utils';
import type { CurrentMember } from '../../src/members/members.interface';
import { MemberRolesUtils } from '../../src/members/utils/member-roles.utils';
import { OrganizationMapper } from '../../src/organizations/organization.mapper';
import { OrganizationsService } from '../../src/organizations/organizations.service';
import { createOrganizationBodySchema } from '../../src/organizations/organizations.validators';
import { PrismaOrganizationRepository } from '../../src/organizations/prisma/prisma-organization.repository';
import { PlatformMapper } from '../../src/platform/platform.mapper';
import { PlatformService } from '../../src/platform/platform.service';
import { createSuperAdminBodySchema } from '../../src/platform/platform.validators';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import { testSecretTokens } from '../common/test-config';
import {
  builtinPromptBlocksOver,
  currentMember,
  migratedDatabase,
  tenantSettingsOver,
  passwordLinksOver,
  signInsOver,
  tenancyOver,
  usersOver,
  type TestDatabase,
  entitlementsOver,
} from './database';

// The platform's API (D114, D116) on a migrated PostgreSQL database: the organizations a super
// admin creates, each with its settings (D119), names not unique, an unknown one
// `ORGANIZATION_NOT_FOUND`; the first admin the platform invites, two invitations of one email at
// once; the platform's invitations beside an admin's in one organization; the trail, never carrying
// a link; the super admins the platform makes and their password links; and a super admin's
// password link for a person of an organization.
let db: TestDatabase;
let platform: PlatformService;
let invitations: InvitationsService;
let developer: CurrentMember; // the admin of the seed's organization, Development

// The platform over the real families, each answering its own rows (D114).
const platformOver = (database: TestDatabase, tenantSettings?: TenantSettingsService) => {
  const transactions = new PrismaTransactions(
    database.prisma,
    new PrismaErrorsUtils(),
    new TransactionPauseUtils(),
  );
  const { members, teams, tenants, people } = tenancyOver(database.prisma, transactions);
  const invitationsService = new InvitationsService(
    new PrismaInvitationRepository(
      database.prisma,
      new InvitationMapper(),
      new PrismaErrorsUtils(),
      transactions,
    ),
    new InvitationRulesUtils(new MemberRolesUtils()),
    new InvitationTokenUtils(testSecretTokens()),
    new CryptoService(database.config, new SecretBoxUtils()),
    members,
    teams,
    usersOver(database.prisma, transactions),
    new InvitationMapper(),
    transactions,
    people,
    { welcome: () => Promise.resolve() } as unknown as ConnectorsService,
    signInsOver(database),
    entitlementsOver(database.prisma, transactions),
    database.config,
  );
  const organizations = new OrganizationsService(
    new PrismaOrganizationRepository(database.prisma, transactions, new OrganizationMapper()),
    tenants,
  );
  return {
    invitations: invitationsService,
    platform: new PlatformService(
      organizations,
      tenantSettings ?? tenantSettingsOver(database.prisma, transactions),
      members,
      teams,
      invitationsService,
      usersOver(database.prisma, transactions),
      passwordLinksOver(database, members),
      builtinPromptBlocksOver(database.prisma, transactions),
      new PlatformMapper(),
      transactions,
    ),
  };
};

// What the routes do first: their bodies read by the contracts' schemas.
const createOrganization = (name: string) =>
  platform.createOrganization(createOrganizationBodySchema.parse({ name }));
const inviteForPlatform = (tenantId: string, email: string, organizationRole = 'admin') =>
  platform.invite(tenantId, platformInvitationBodySchema.parse({ email, organizationRole }));

// A person who signs in and is a member of no organization yet.
const person = async (email: string) =>
  (await createPerson(db.prisma, { email, name: email.split('@')[0] ?? email })).id;

const tokenOf = (url: string) => url.split('#')[1] ?? '';

beforeAll(async () => {
  db = await migratedDatabase();
  ({ platform, invitations } = platformOver(db));
  developer = await currentMember(db.prisma, DEVELOPMENT_SEED.memberId);
}, 60_000);

afterAll(() => db.close());

describe('The organizations of the platform (D114), on a migrated PostgreSQL database', () => {
  test("Given a name, when a super admin creates an organization, then it is listed with no people, no team and no invitation, beside the seed's with its own counts", async () => {
    const acme = await createOrganization('  Acme  ');

    expect(acme).toMatchObject({ name: 'Acme' });
    const listed = await platform.listOrganizations();
    expect(listed.find(({ id }) => id === acme.id)).toEqual({
      id: acme.id,
      name: acme.name,
      createdAt: acme.createdAt,
      admins: 0,
      members: 0,
      teams: 0,
      openInvitations: 0,
    });
    expect(listed.find(({ id }) => id === DEVELOPMENT_SEED.organizationId)).toMatchObject({
      admins: 1,
      members: 0,
      teams: 1,
    });
  });

  test('Given a new organization, when the platform creates it, then it has its settings, with a log retention of 30 days (D119)', async () => {
    const acme = await createOrganization('Retained');

    expect(
      await db.prisma.tenantSettings.findUnique({
        where: { tenantId: acme.id },
        select: { logRetentionDays: true },
      }),
    ).toEqual({ logRetentionDays: 30 });
  });

  test('Given settings that cannot be made, when the platform creates an organization, then nothing is made: an organization never exists without them (D119)', async () => {
    const before = await db.prisma.organization.count();
    const failing = platformOver(db, {
      ensureFor: () => Promise.reject(new Error('no settings')),
    } as unknown as TenantSettingsService);

    await expect(
      failing.platform.createOrganization(createOrganizationBodySchema.parse({ name: 'Half' })),
    ).rejects.toThrow('no settings');

    expect(await db.prisma.organization.count()).toBe(before);
  });

  test('Given an organization of that name already, when another is created with it, then both exist: names need not be unique', async () => {
    const first = await createOrganization('Twins');
    const second = await createOrganization('Twins');

    expect(second.id).not.toBe(first.id);
  });

  test('Given an id of no organization, when its registry is read or someone invited into it, then it is refused ORGANIZATION_NOT_FOUND', async () => {
    await expect(platform.registryOf('no-such-organization')).rejects.toMatchObject({
      code: 'ORGANIZATION_NOT_FOUND',
    });
    await expect(inviteForPlatform('no-such-organization', 'x@acme.example')).rejects.toMatchObject(
      { code: 'ORGANIZATION_NOT_FOUND' },
    );
  });
});

describe('The first admin of an organization, invited by the platform (D114)', () => {
  test('Given a new organization, when the super admin invites its admin and they accept, then they are its admin, the invitation had no inviter, and the registry shows them', async () => {
    const labs = await createOrganization('Acme Labs');
    const { invitation, url } = await inviteForPlatform(labs.id, 'Hank@Labs.Acme.example');

    expect(invitation).toMatchObject({
      email: 'hank@labs.acme.example',
      organizationRole: 'admin',
      team: null,
      invitedBy: null,
    });
    expect(url).toMatch(/\/join#[\w-]{43}$/);
    expect((await platform.registryOf(labs.id)).invitations).toEqual([invitation]);

    await invitations.accept(
      { userId: await person('hank@labs.acme.example') },
      { token: tokenOf(url) },
    );

    const registry = await platform.registryOf(labs.id);
    expect(registry.people).toEqual([
      expect.objectContaining({
        email: 'hank@labs.acme.example',
        role: 'admin',
        deactivated: false,
      }),
    ]);
    expect(registry.invitations).toEqual([]);
    expect((await platform.listOrganizations()).find(({ id }) => id === labs.id)).toMatchObject({
      admins: 1,
      members: 0,
      openInvitations: 0,
    });
  });

  test('Given a member of the organization, when the super admin invites them, then it is refused ALREADY_A_MEMBER', async () => {
    await expect(
      inviteForPlatform(DEVELOPMENT_SEED.organizationId, 'developer@localhost', 'member'),
    ).rejects.toMatchObject({ code: 'ALREADY_A_MEMBER' });
  });

  test('Given two invitations of one email sent by the platform at once, when both are written, then one is and the other is refused ALREADY_INVITED, with its link to copy', async () => {
    const retail = await createOrganization('Acme Retail');

    const results = await Promise.allSettled([
      inviteForPlatform(retail.id, 'bill@retail.acme.example'),
      inviteForPlatform(retail.id, 'bill@retail.acme.example'),
    ]);

    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    const refused = results.find(
      (result): result is PromiseRejectedResult => result.status === 'rejected',
    );
    expect(refused?.reason).toMatchObject({ code: 'ALREADY_INVITED' });
    expect((refused?.reason as Error).message).toContain('copy its link');
  });
});

describe("The platform's invitations and an admin's, in one organization (D114)", () => {
  test("Given an admin's open invitation of an email, when the super admin invites it, then it is refused ALREADY_INVITED, saying the organization's admin revokes it", async () => {
    await invitations.invite(
      developer,
      createInvitationBodySchema.parse({ email: 'cleo@acme.example', organizationRole: 'member' }),
    );

    const refusal = inviteForPlatform(DEVELOPMENT_SEED.organizationId, 'cleo@acme.example');

    await expect(refusal).rejects.toMatchObject({ code: 'ALREADY_INVITED' });
    await expect(refusal).rejects.toThrow(/an admin of the organization can revoke it/);
  });

  test("Given an admin's invitation, when the super admin copies its link or revokes it, then it is not found; the platform's own, it copies and revokes", async () => {
    const byAdmin = await invitations.invite(
      developer,
      createInvitationBodySchema.parse({ email: 'dina@acme.example', organizationRole: 'member' }),
    );
    const byPlatform = await inviteForPlatform(
      DEVELOPMENT_SEED.organizationId,
      'eve@acme.example',
      'member',
    );
    const { tenantId } = developer;

    await expect(platform.invitationLink(tenantId, byAdmin.invitation.id)).rejects.toMatchObject({
      code: 'INVITATION_NOT_FOUND',
    });
    await expect(platform.revokeInvitation(tenantId, byAdmin.invitation.id)).rejects.toMatchObject({
      code: 'INVITATION_NOT_FOUND',
    });
    expect(await platform.invitationLink(tenantId, byPlatform.invitation.id)).toEqual({
      url: byPlatform.url,
    });

    await platform.revokeInvitation(tenantId, byPlatform.invitation.id);

    const open = (await platform.registryOf(tenantId)).invitations.map(({ id }) => id);
    expect(open).toContain(byAdmin.invitation.id);
    expect(open).not.toContain(byPlatform.invitation.id);
  });

  test("Given the platform's invitation, when the organization's admin lists the invitations, then they see it, copy its link and revoke it: it has no inviter, so its admins handle it", async () => {
    const { invitation, url } = await inviteForPlatform(
      DEVELOPMENT_SEED.organizationId,
      'fay@acme.example',
      'member',
    );

    expect((await invitations.list(developer)).map(({ id }) => id)).toContain(invitation.id);
    expect(await invitations.link(developer, invitation.id)).toEqual({ url });

    await invitations.revoke(developer, invitation.id);

    await expect(
      platform.invitationLink(DEVELOPMENT_SEED.organizationId, invitation.id),
    ).rejects.toMatchObject({ code: 'INVITATION_NOT_FOUND' });
  });

  test('Given an invitation of another organization, when the super admin names it under this one, then it is not found', async () => {
    const other = await createOrganization('Acme Travel');
    const { invitation } = await inviteForPlatform(other.id, 'gus@travel.acme.example');

    await expect(
      platform.invitationLink(DEVELOPMENT_SEED.organizationId, invitation.id),
    ).rejects.toMatchObject({ code: 'INVITATION_NOT_FOUND' });
  });
});

describe('The trail of the platform (D114)', () => {
  test('Given a super admin who creates an organization, invites into it and revokes, when each is done, then each is logged with its ids and the email, never the link', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);

    const organization = await createOrganization('Acme Logged');
    const { invitation, url } = await inviteForPlatform(organization.id, 'ivy@logged.acme.example');
    await platform.revokeInvitation(organization.id, invitation.id);

    const lines = log.mock.calls.map(([message]) => String(message));
    log.mockRestore();
    expect(lines).toEqual([
      `A super admin created the organization ${organization.id}`,
      `A super admin invited ivy@logged.acme.example into the organization ${organization.id} as admin (invitation ${invitation.id})`,
      `A super admin revoked the invitation ${invitation.id} of the organization ${organization.id}`,
    ]);
    expect(lines.join('\n')).not.toContain(tokenOf(url));
  });
});

describe('The super admins the platform makes (D116)', () => {
  test("Given an email with no account, when the platform makes a super admin, then the user has the platform's role and no password, a password link is answered for them, and the trail never carries it", async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);

    const { superAdmin, url } = await platform.createSuperAdmin(
      createSuperAdminBodySchema.parse({ email: ' Root@Acme.example ', name: 'Root' }),
    );

    const lines = log.mock.calls.map(([message]) => String(message));
    log.mockRestore();
    expect(superAdmin).toEqual({
      id: expect.any(String),
      email: 'root@acme.example',
      name: 'Root',
    });
    expect(
      await db.prisma.user.findUniqueOrThrow({
        where: { id: superAdmin.id },
        select: { platformRole: true, passwordHash: true },
      }),
    ).toEqual({ platformRole: 'super_admin', passwordHash: null });
    expect(url).toMatch(/\/password#[\w-]{43}$/);
    expect(await db.prisma.passwordLink.count({ where: { userId: superAdmin.id } })).toBe(1);
    expect(lines).toEqual([`The platform made the super admin ${superAdmin.id}`]);
    expect(lines.join('\n')).not.toContain(tokenOf(url));
  });

  test('Given an email that has an account, when the platform makes a super admin of it, then it is refused SUPER_ADMIN_EMAIL_TAKEN and nobody is changed', async () => {
    await expect(
      platform.createSuperAdmin(
        createSuperAdminBodySchema.parse({ email: 'developer@localhost', name: 'Developer' }),
      ),
    ).rejects.toMatchObject({ code: 'SUPER_ADMIN_EMAIL_TAKEN' });
    expect(
      await db.prisma.user.findUniqueOrThrow({
        where: { id: DEVELOPMENT_SEED.userId },
        select: { platformRole: true },
      }),
    ).toEqual({ platformRole: null });
  });

  test('Given a super admin, when the platform makes another link for them, then it replaces the open one; for a user who is no super admin, it is refused SUPER_ADMIN_NOT_FOUND', async () => {
    const { superAdmin, url } = await platform.createSuperAdmin(
      createSuperAdminBodySchema.parse({ email: 'again@acme.example', name: 'Again' }),
    );

    const next = await platform.superAdminPasswordLink(superAdmin.id);

    expect(next.url).not.toBe(url);
    expect(await db.prisma.passwordLink.count({ where: { userId: superAdmin.id } })).toBe(1);
    await expect(platform.superAdminPasswordLink(DEVELOPMENT_SEED.userId)).rejects.toMatchObject({
      code: 'SUPER_ADMIN_NOT_FOUND',
    });
  });
});

describe("A super admin's password link for a person of an organization", () => {
  test('Given an admin of an organization, when a super admin makes their password link, then it is made and logged without it', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);

    const { url } = await platform.memberPasswordLink(
      DEVELOPMENT_SEED.organizationId,
      DEVELOPMENT_SEED.memberId,
    );

    const lines = log.mock.calls.map(([message]) => String(message));
    log.mockRestore();
    expect(url).toMatch(/\/password#[\w-]{43}$/);
    expect(lines).toEqual([
      `A super admin made a password link for the member ${DEVELOPMENT_SEED.memberId} of the organization ${DEVELOPMENT_SEED.organizationId}`,
    ]);
    expect(lines.join('\n')).not.toContain(tokenOf(url));
  });

  test('Given a member of a team, when a super admin makes their password link, then it is made; for one deactivated, it is refused PASSWORD_LINK_FOR_DEACTIVATED', async () => {
    const member = await db.prisma.member.create({
      data: {
        tenantId: DEVELOPMENT_SEED.organizationId,
        tenantKind: 'organization',
        userId: await person('hal@acme.example'),
        role: 'member',
      },
      select: { id: true },
    });

    const { url } = await platform.memberPasswordLink(DEVELOPMENT_SEED.organizationId, member.id);

    expect(url).toMatch(/\/password#[\w-]{43}$/);
    await db.prisma.member.update({
      where: { id: member.id },
      data: { removedAt: new Date() },
    });
    await expect(
      platform.memberPasswordLink(DEVELOPMENT_SEED.organizationId, member.id),
    ).rejects.toMatchObject({ code: 'PASSWORD_LINK_FOR_DEACTIVATED' });
  });

  test('Given a member of another organization or an unknown organization, when a super admin names them, then it is refused MEMBER_NOT_FOUND or ORGANIZATION_NOT_FOUND', async () => {
    const other = await createOrganization('Acme Elsewhere');

    await expect(
      platform.memberPasswordLink(other.id, DEVELOPMENT_SEED.memberId),
    ).rejects.toMatchObject({ code: 'MEMBER_NOT_FOUND' });
    await expect(
      platform.memberPasswordLink('no-such-organization', DEVELOPMENT_SEED.memberId),
    ).rejects.toMatchObject({ code: 'ORGANIZATION_NOT_FOUND' });
  });
});
