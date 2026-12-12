import { createPerson, createOrganization } from './tenant-rows';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PaginationUtils } from '../../src/common/utils/pagination.utils';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { MemberMapper } from '../../src/members/member.mapper';
import { PrismaMemberRepository } from '../../src/members/prisma/prisma-member.repository';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import { HumanActionMapper } from '../../src/work/human-actions/human-action.mapper';
import { PrismaHumanActionRepository } from '../../src/work/human-actions/prisma/prisma-human-action.repository';
import {
  addMember,
  createProject,
  migratedDatabase,
  type TestDatabase,
  developer,
  developerOwns,
} from './database';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';
import type { OneTimeCodePurpose } from '../../src/one-time-codes/one-time-codes.types';

// Each rule the migrations write by hand (D111: the baseline's, then 13b's), seen to refuse by its
// name, beside a write it lets through: what Prisma does not express is held by PostgreSQL alone, so
// nothing else tries it.
let db: TestDatabase;
let colleague: string;
let otherTeam: string;
let projectId: string;
let connectorId: string;

const OTHER_ORGANIZATION = 'organization-other';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

beforeAll(async () => {
  db = await migratedDatabase();
  colleague = await addMember(db.prisma, 'bea');
  await createOrganization(db.prisma, { id: OTHER_ORGANIZATION, name: 'Other' });
  otherTeam = (
    await db.prisma.team.create({
      data: { organizationId: OTHER_ORGANIZATION, name: 'Elsewhere' },
      select: { id: true },
    })
  ).id;
  projectId = (await createProject(db.prisma)).id;
  connectorId = (
    await db.prisma.connector.create({
      data: {
        ...developer,
        key: 'tracker',
        name: 'Tracker',
        description: '',
        kind: 'api',
        authMode: 'credential',
        authScheme: 'bearer',
      },
      select: { id: true },
    })
  ).id;
}, 60_000);

afterAll(() => db.close());

const invitation = (fields: Record<string, string | null> = {}) => ({
  organizationId: DEVELOPMENT_SEED.organizationId,
  organizationRole: 'member' as const,
  email: 'ada@example.com',
  tokenHash: `hash-${Math.random()}`,
  invitedById: DEVELOPMENT_SEED.userId,
  expiresAt: new Date(Date.now() + WEEK_MS),
  ...fields,
});

const role = (
  fields: Partial<{ role: 'tickets' | 'documentation' | 'logs' }> & Record<string, string | null>,
) => ({ projectId, connectorId, role: 'tickets' as const, ...fields });

// What a one-time code's row carries beside its code: a registration's, or nothing.
interface CodeDetails {
  name: string | null;
  passwordHash: string | null;
}

// A one-time code's row (D189), each field written: what its CHECKs read.
const oneTimeCode = (purpose: OneTimeCodePurpose, email: string, details: CodeDetails, tries = 0) =>
  db.prisma.oneTimeCode.create({
    data: {
      purpose,
      email,
      name: details.name,
      passwordHash: details.passwordHash,
      codeHash: 'a-code-hmac',
      tries,
      expiresAt: new Date(Date.now() + 60_000),
    },
  });

const REGISTERED: CodeDetails = { name: 'Ada', passwordHash: 'scrypt$hash' };
const NO_DETAILS: CodeDetails = { name: null, passwordHash: null };

describe('The CHECKs of the baseline migration', () => {
  test.each([
    [
      'project_connectors_project_key_check',
      'a Tickets role with no project key',
      () => db.prisma.projectConnector.create({ data: role({ projectKey: null }) }),
    ],
    [
      'project_connectors_label_check',
      'a label beside a role other than Tickets',
      () =>
        db.prisma.projectConnector.create({
          data: role({ role: 'logs', projectKey: null, label: 'Logs' }),
        }),
    ],
    [
      'project_connectors_pages_check',
      'the ADRs page on a role other than Documentation',
      () =>
        db.prisma.projectConnector.create({
          data: role({ projectKey: 'PAY', adrLocation: 'https://wiki/adr' }),
        }),
    ],
    [
      'members_settings_resolver_slots_check',
      'no resolver for a member',
      () =>
        db.prisma.memberSettings.create({
          data: { memberId: colleague, resolverSlots: 0 },
        }),
    ],
    [
      'user_settings_muted_notifications_check',
      "a Permission request muted (D161), in the person's settings (D179)",
      async () =>
        db.prisma.userSettings.create({
          data: {
            userId: (
              await db.prisma.member.findUniqueOrThrow({
                where: { id: colleague },
                select: { userId: true },
              })
            ).userId,
            mutedNotifications: ['build_failed', 'permission_request'],
          },
        }),
    ],
    [
      'sign_ins_device_name_of_desktop',
      'a desktop sign-in naming no machine (D175)',
      async () =>
        db.prisma.signIn.create({
          data: {
            userId: (
              await db.prisma.member.findUniqueOrThrow({
                where: { id: colleague },
                select: { userId: true },
              })
            ).userId,
            tokenHash: 'a-desktop-sign-in-of-no-machine',
            kind: 'desktop',
            lastUsedAt: new Date(),
            expiresAt: new Date(Date.now() + 60_000),
          },
        }),
    ],
    [
      'invitations_team_role_with_team',
      'a team role with no team',
      () => db.prisma.invitation.create({ data: invitation({ teamRole: 'member' }) }),
    ],
    [
      'users_email_normalized',
      "a user's email with capitals",
      () => createPerson(db.prisma, { subject: 'dev:ada', email: 'Ada@example.com', name: 'Ada' }),
    ],
    [
      'invitations_email_normalized',
      "an invitation's email with spaces",
      () => db.prisma.invitation.create({ data: invitation({ email: ' ada@example.com' }) }),
    ],
    [
      'one_time_codes_tries_check',
      'a code typed a sixth time (D189)',
      () => oneTimeCode('registration', 'six@example.com', REGISTERED, 6),
    ],
    [
      'one_time_codes_email_normalized',
      "a code's email with capitals",
      () => oneTimeCode('password_reset', 'Ada@example.com', NO_DETAILS),
    ],
    [
      'one_time_codes_details_by_purpose',
      "a registration's code with no password's hash",
      () => oneTimeCode('registration', 'no-hash@example.com', { name: 'Ada', passwordHash: null }),
    ],
    [
      'one_time_codes_details_by_purpose',
      "a password reset's code carrying a name",
      () => oneTimeCode('password_reset', 'named@example.com', { name: 'Ada', passwordHash: null }),
    ],
  ])('Given %s, when %s is written, then PostgreSQL refuses it', async (name, _write, write) => {
    await expect(write()).rejects.toThrow(`violates check constraint "${name}"`);
  });

  test('Given the CHECKs, when rows that keep them are written, then PostgreSQL takes them', async () => {
    await db.prisma.projectConnector.create({ data: role({ projectKey: 'PAY', label: 'Bugs' }) });
    await db.prisma.memberSettings.create({ data: { memberId: colleague, resolverSlots: 1 } });
    await createPerson(db.prisma, { subject: 'dev:cleo', email: 'cleo@example.com', name: 'Cleo' });
    await oneTimeCode('registration', 'both@example.com', REGISTERED, 5);
    await oneTimeCode('password_reset', 'both@example.com', NO_DETAILS);

    expect(await db.prisma.projectConnector.count({ where: { projectId } })).toBe(1);
    expect(await db.prisma.oneTimeCode.count({ where: { email: 'both@example.com' } })).toBe(2);
  });
});

describe('The triggers of the baseline migration', () => {
  test('Given a team of another organization, when an invitation names it, then PostgreSQL refuses it INVITATION_TEAM_OF_ANOTHER_ORGANIZATION', async () => {
    await expect(
      db.prisma.invitation.create({
        data: invitation({ teamId: otherTeam, teamRole: 'member' }),
      }),
    ).rejects.toThrow('INVITATION_TEAM_OF_ANOTHER_ORGANIZATION');
  });

  test('Given a team of another organization, when a member joins it, then PostgreSQL refuses it TEAM_MEMBER_OF_ANOTHER_ORGANIZATION', async () => {
    await expect(
      db.prisma.teamMember.create({
        data: { teamId: otherTeam, memberId: colleague, role: 'member' },
      }),
    ).rejects.toThrow('TEAM_MEMBER_OF_ANOTHER_ORGANIZATION');
  });
});

describe('The partial unique indexes of the baseline migration', () => {
  test('Given an open invitation for an email, when another is sent to it, then PostgreSQL refuses it', async () => {
    await db.prisma.invitation.create({ data: invitation({ email: 'dan@example.com' }) });

    await expect(
      db.prisma.invitation.create({ data: invitation({ email: 'dan@example.com' }) }),
    ).rejects.toThrow('invitations_one_open_per_email');
  });

  test("Given a member's selected harness, when another is selected beside it, then PostgreSQL refuses it", async () => {
    const harnesses = await Promise.all(
      ['one', 'two'].map((key) =>
        db.prisma.harness.create({
          data: { key, name: key, description: '' },
          select: { id: true },
        }),
      ),
    );
    await db.prisma.harnessConfiguration.create({
      data: { harnessId: harnesses[0].id, memberId: colleague, selected: true },
    });

    await expect(
      db.prisma.harnessConfiguration.create({
        data: { harnessId: harnesses[1].id, memberId: colleague, selected: true },
      }),
    ).rejects.toThrow('harnesses_configurations_one_selected_per_member');
  });
});

describe('The memberships of a team over time (D151)', () => {
  test('Given a member in a team, when a second open row is written for them, then PostgreSQL refuses it; a closed row beside the open one is history, and passes', async () => {
    const team = await db.prisma.team.create({
      data: { organizationId: DEVELOPMENT_SEED.organizationId, name: 'History' },
      select: { id: true },
    });
    const membership = { teamId: team.id, memberId: colleague, role: 'member' as const };
    await db.prisma.teamMember.create({ data: membership });

    await expect(db.prisma.teamMember.create({ data: membership })).rejects.toThrow(
      'team_members_one_open_per_member',
    );
    await db.prisma.teamMember.updateMany({
      where: { teamId: team.id, memberId: colleague },
      data: { leftAt: new Date() },
    });
    await db.prisma.teamMember.create({ data: membership });
    expect(await db.prisma.teamMember.count({ where: { teamId: team.id } })).toBe(2);
  });
});

describe('An admin kept in every organization (D38), with writers at once', () => {
  test('Given an organization with two admins, when each is demoted at the same time, then PostgreSQL lets one through and refuses the other ORGANIZATION_WITHOUT_ADMIN', async () => {
    // given: the member and a colleague, the organization's two admins
    await db.prisma.member.update({
      where: { id: colleague },
      data: { role: 'admin' },
    });

    // when: both demoted at once, each in a transaction that stays open a moment after its update,
    // in PostgreSQL's default isolation, as a write outside the service's units of work runs
    const results = await Promise.allSettled(
      [DEVELOPMENT_SEED.memberId, colleague].map((id) =>
        db.prisma.$transaction(async (tx) => {
          await tx.member.update({ where: { id }, data: { role: 'member' } });
          await new Promise((resolve) => setTimeout(resolve, 100));
        }),
      ),
    );

    // then
    expect(results.map((result) => result.status).toSorted()).toEqual(['fulfilled', 'rejected']);
    expect(String(results.find((result) => result.status === 'rejected')?.reason)).toContain(
      'ORGANIZATION_WITHOUT_ADMIN',
    );
    expect(
      await db.prisma.member.count({
        where: { tenantId: DEVELOPMENT_SEED.organizationId, role: 'admin', removedAt: null },
      }),
    ).toBe(1);
  });

  test('Given an organization with two admins, when a unit of work that read first deactivates one while a write outside it demotes the other, then PostgreSQL refuses the unit of work ORGANIZATION_WITHOUT_ADMIN', async () => {
    // given: the member and a colleague, the organization's two admins
    await db.prisma.member.updateMany({
      where: { id: { in: [DEVELOPMENT_SEED.memberId, colleague] } },
      data: { role: 'admin', removedAt: null },
    });
    const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    // when: a Serializable unit of work reads before the demotion commits, and deactivates after it;
    // the demotion runs in PostgreSQL's default isolation, as a write outside a unit of work does
    const [deactivation, demotion] = await Promise.allSettled([
      db.transactions.run(async () => {
        const members = db.transactions.client().member;
        await members.count({ where: { tenantId: DEVELOPMENT_SEED.organizationId } });
        await pause(200);
        await members.update({ where: { id: colleague }, data: { removedAt: new Date() } });
      }),
      pause(50).then(() =>
        db.prisma.member.update({
          where: { id: DEVELOPMENT_SEED.memberId },
          data: { role: 'member' },
        }),
      ),
    ]);

    // then
    expect(demotion.status).toBe('fulfilled');
    expect(deactivation.status).toBe('rejected');
    expect(String(deactivation.status === 'rejected' && deactivation.reason)).toContain(
      'ORGANIZATION_WITHOUT_ADMIN',
    );
    expect(
      await db.prisma.member.count({
        where: { tenantId: DEVELOPMENT_SEED.organizationId, role: 'admin', removedAt: null },
      }),
    ).toBe(1);
  });
});

describe("The member repository's reading of these refusals", () => {
  const members = () =>
    new PrismaMemberRepository(
      db.prisma,
      new MemberMapper(),
      db.transactions,
      new PrismaErrorsUtils(),
    );

  test('Given the last admin, when a unit of work deactivates them, then the refusal is answered null and the unit of work goes on', async () => {
    // given: the member, the organization's only admin
    await db.prisma.member.update({
      where: { id: DEVELOPMENT_SEED.memberId },
      data: { role: 'admin', removedAt: null },
    });
    await db.prisma.member.update({
      where: { id: colleague },
      data: { role: 'member' },
    });

    // when
    const { refused, members: present } = await db.transactions.run(async () => ({
      refused: await members().deactivate(developer, DEVELOPMENT_SEED.memberId, new Date()),
      members: await db.transactions.client().member.count({
        where: { tenantId: DEVELOPMENT_SEED.organizationId, removedAt: null },
      }),
    }));

    // then
    expect(refused).toBeNull();
    expect(present).toBeGreaterThan(0);
  });

  test('Given a person who is a member of an organization, when they are ensured a member of another, then it is refused by one organization per person, never read as a member that exists', async () => {
    await expect(
      members().ensure({
        id: 'member-elsewhere',
        tenantId: OTHER_ORGANIZATION,
        userId: DEVELOPMENT_SEED.userId,
        role: 'member',
      }),
    ).rejects.toThrow('members_one_organization_per_person');
  });
});

describe("The model's gaps closed in PostgreSQL (D111)", () => {
  const credential = (fields: Record<string, string | null>) => ({
    tenantId: DEVELOPMENT_SEED.organizationId,
    memberId: DEVELOPMENT_SEED.memberId,
    label: 'token',
    secret: 'v1:x',
    hint: '…x',
    ...fields,
  });

  test("Given a credential of no connector nor harness, or of both, when it is written, then PostgreSQL refuses it; a connector's alone passes", async () => {
    const { id: harnessId } = await db.prisma.harness.create({
      data: { key: 'three', name: 'three', description: '' },
      select: { id: true },
    });

    await expect(db.prisma.credential.create({ data: credential({}) })).rejects.toThrow(
      'credentials_of_one_owner',
    );
    await expect(
      db.prisma.credential.create({ data: credential({ connectorId, harnessId }) }),
    ).rejects.toThrow('credentials_of_one_owner');
    await db.prisma.credential.create({ data: credential({ connectorId }) });
    await db.prisma.credential.deleteMany({ where: { connectorId } });
  });

  test("Given a member's connector, when a credential of a colleague is written for it, then PostgreSQL refuses it (D32)", async () => {
    await expect(
      db.prisma.credential.create({ data: credential({ connectorId, memberId: colleague }) }),
    ).rejects.toThrow('credentials_connector_id_member_id_fkey');
  });

  test('Given a plan ticket at a position, when another is written at it outside a transaction, then PostgreSQL refuses it; two swapped in one transaction pass', async () => {
    // given
    const { id: planId } = await db.prisma.plan.create({
      data: { ...developerOwns, title: 'Positions' },
      select: { id: true },
    });
    const ticket = (position: number, title: string) => ({
      planId,
      projectId,
      position,
      type: 'story' as const,
      title,
      impactedService: 'checkout',
      storyPoints: 1,
      description: '',
    });
    const [first, second] = [
      await db.prisma.planTicket.create({ data: ticket(1, 'First'), select: { id: true } }),
      await db.prisma.planTicket.create({ data: ticket(2, 'Second'), select: { id: true } }),
    ];

    // when, then: alone, a statement is its own transaction, checked at its end
    await expect(db.prisma.planTicket.create({ data: ticket(1, 'Third') })).rejects.toThrow(
      'plan_tickets_one_per_position',
    );
    await db.transactions.run(async () => {
      const tx = db.transactions.client();
      await tx.planTicket.update({ where: { id: first.id }, data: { position: 2 } });
      await tx.planTicket.update({ where: { id: second.id }, data: { position: 1 } });
    });
    expect(
      await db.prisma.planTicket.findMany({
        where: { planId },
        select: { title: true },
        orderBy: { position: 'asc' },
      }),
    ).toEqual([{ title: 'Second' }, { title: 'First' }]);
  });
});

describe('One open human action of a project per ticket and message (human_actions_one_open)', () => {
  const actions = () =>
    new PrismaHumanActionRepository(
      db.prisma,
      new HumanActionMapper(new CodeHostsService([], new RepositoryUrlUtils())),
      new PaginationUtils(),
      db.transactions,
      new PrismaErrorsUtils(),
      new OptionalUtils(),
      db.writer,
    );
  const item = (message: string, ticketKey: string | null = 'PAY-1') => ({
    owner: developer,
    projectId,
    actorType: null,
    slot: null,
    ticketKey,
    message,
  });

  test('Given two identical items added at the same instant, when both are written, then one is created and the other answered with it', async () => {
    const results = await Promise.all([
      actions().add(item('reply to the reviewer')),
      actions().add(item('reply to the reviewer')),
    ]);

    expect(results.map(({ created }) => created).toSorted()).toEqual([false, true]);
    expect(new Set(results.map(({ action }) => action.id)).size).toBe(1);
  });

  test('Given an item of no ticket, when it is added twice, then the second is the first: NULLS NOT DISTINCT', async () => {
    const first = await actions().add(item('decide the retries', null));
    const second = await actions().add(item('decide the retries', null));

    expect(second).toEqual({ created: false, action: first.action });
  });

  test('Given an item done, when the same is added again, then it is a new open one', async () => {
    const { action } = await actions().add(item('open the PR from fix/PAY-1'));
    await actions().setDone(developer, action.id, true, new Date());

    expect((await actions().add(item('open the PR from fix/PAY-1'))).created).toBe(true);
  });

  test('Given a message longer than an index entry holds, when it is added twice, then it is kept once: the index reads its hash', async () => {
    // Random, so that PostgreSQL cannot compress it into an entry
    const long = randomBytes(6_000).toString('base64');

    expect((await actions().add(item(long))).created).toBe(true);
    expect((await actions().add(item(long))).created).toBe(false);
  });

  test('Given an item added inside a unit of work, when it is already open, then the unit of work goes on: the insert is a part of it', async () => {
    await actions().add(item('rebase the branch'));

    const answer = await db.transactions.run(async () => {
      const added = await actions().add(item('rebase the branch'));
      const open = await db.transactions.client().humanAction.count({ where: { done: false } });
      return { created: added.created, open };
    });

    expect(answer.created).toBe(false);
    expect(answer.open).toBeGreaterThan(0);
  });
});

describe('Every row belongs to a tenant (D174)', () => {
  const personalTenantOf = async (userId: string): Promise<string> =>
    (
      await db.prisma.member.findFirstOrThrow({
        where: { userId, tenantKind: 'personal' },
        select: { tenantId: true },
      })
    ).tenantId;

  test('Given a user written alone, when the transaction commits, then PostgreSQL refuses it (USER_WITHOUT_PERSONAL_TENANT); with their own tenant and its member, it passes', async () => {
    await expect(
      db.prisma.user.create({ data: { email: 'alone@example.com', name: 'Alone' } }),
    ).rejects.toThrow('USER_WITHOUT_PERSONAL_TENANT');

    const person = await createPerson(db.prisma, { email: 'alone@example.com', name: 'Alone' });

    expect(await personalTenantOf(person.id)).toEqual(expect.any(String));
  });

  test("Given a person's own member, when it is deleted, then PostgreSQL refuses it at commit (USER_WITHOUT_PERSONAL_TENANT); with the user, it goes", async () => {
    const person = await createPerson(db.prisma, { email: 'kept@example.com', name: 'Kept' });
    const tenantId = await personalTenantOf(person.id);

    await expect(db.prisma.tenant.delete({ where: { id: tenantId } })).rejects.toThrow(
      'USER_WITHOUT_PERSONAL_TENANT',
    );
    await db.prisma.user.delete({ where: { id: person.id } });

    expect(await db.prisma.member.count({ where: { tenantId } })).toBe(0);
  });

  test('Given a person with their own tenant, when a second is made for them, then PostgreSQL refuses it (members_one_personal_tenant_per_person)', async () => {
    const person = await createPerson(db.prisma, { email: 'twice@example.com', name: 'Twice' });

    await expect(
      db.prisma.tenant.create({
        data: { kind: 'personal', members: { create: { userId: person.id } } },
      }),
    ).rejects.toThrow('members_one_personal_tenant_per_person');
  });

  test("Given a person's own tenant, when its member is given a role, or an organization's member none, then PostgreSQL refuses it (members_role_in_an_organization)", async () => {
    const person = await createPerson(db.prisma, { email: 'role@example.com', name: 'Role' });

    await expect(
      db.prisma.member.updateMany({
        where: { userId: person.id, tenantKind: 'personal' },
        data: { role: 'admin' },
      }),
    ).rejects.toThrow('members_role_in_an_organization');
    await expect(
      db.prisma.member.update({ where: { id: colleague }, data: { role: null } }),
    ).rejects.toThrow('members_role_in_an_organization');
  });

  test("Given a person's own tenant, when an organization is written on it, then PostgreSQL refuses it: an organization is an organization's tenant", async () => {
    const person = await createPerson(db.prisma, { email: 'org@example.com', name: 'Org' });
    const tenantId = await personalTenantOf(person.id);

    await expect(
      db.prisma
        .$executeRaw`INSERT INTO "organizations" ("id", "name") VALUES (${tenantId}, 'Mine')`,
    ).rejects.toThrow('organizations_id_tenant_kind_fkey');
    await expect(
      db.prisma
        .$executeRaw`INSERT INTO "organizations" ("id", "tenant_kind", "name") VALUES (${tenantId}, 'personal', 'Mine')`,
    ).rejects.toThrow('organizations_of_an_organization_tenant');
  });

  test("Given a person's own member, when it is put in a team, then PostgreSQL refuses it (TEAM_MEMBER_OF_ANOTHER_ORGANIZATION): a personal tenant has no team", async () => {
    const person = await createPerson(db.prisma, { email: 'team@example.com', name: 'Team' });
    const own = await db.prisma.member.findFirstOrThrow({
      where: { userId: person.id, tenantKind: 'personal' },
      select: { id: true },
    });

    await expect(
      db.prisma.teamMember.create({
        data: { teamId: DEVELOPMENT_SEED.teamId, memberId: own.id, role: 'member' },
      }),
    ).rejects.toThrow('TEAM_MEMBER_OF_ANOTHER_ORGANIZATION');
  });

  test('Given a super admin, when they are made a member of a tenant of their own, then PostgreSQL refuses it (SUPER_ADMIN_NOT_A_MEMBER)', async () => {
    const superAdmin = await db.prisma.user.create({
      data: { email: 'root@example.com', name: 'Root', platformRole: 'super_admin' },
      select: { id: true },
    });

    await expect(
      db.prisma.tenant.create({
        data: { kind: 'personal', members: { create: { userId: superAdmin.id } } },
      }),
    ).rejects.toThrow('SUPER_ADMIN_NOT_A_MEMBER');
  });
});
