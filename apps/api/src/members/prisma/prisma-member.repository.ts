import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import {
  MemberMapper,
  currentMemberSelect,
  inviteeSelect,
  meSelect,
  memberAccountSelect,
  memberViewSelect,
  memberUserSelect,
  ownerSelect,
  ownerViewSelect,
} from '../member.mapper';
import { MemberRepository } from '../member.repository';
import {
  FIRST_MEMBERSHIP,
  IN_AN_ORGANIZATION,
  IN_THEIR_OWN_TENANT,
  PRESENT,
} from './prisma-member.queries';
import {
  ONE_ORGANIZATION_PER_PERSON,
  ORGANIZATION_WITHOUT_ADMIN,
  SUPER_ADMIN_NOT_A_MEMBER,
} from '../members.constants';
import { AlreadyInAnOrganization, SuperAdminNotAMember } from '../members.errors';
import type { DomainError } from '../../common/domain-error';
import type {
  MemberAccess,
  MemberAccount,
  MemberInput,
  MemberUser,
  MembershipInput,
  OrganizationRoleCount,
} from '../members.interface';
import type { InviteeRecord, MemberRecord, OrganizationRole, MeView } from '../members.types';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import type { OwnerView } from '../../tenancy/tenancy.types';

// The members in PostgreSQL: the two reads of every request — the guard's member and who is asking,
// each one statement with its teams (D122) —, the lists and names of a tenant's members, a role set,
// a member admitted or made again, a person's own tenant, and a deactivation (D74). What PostgreSQL
// refuses of an admission — one organization per person, a super admin never a member (D116) — is
// read back as its refusal.
@Injectable()
export class PrismaMemberRepository extends MemberRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: MemberMapper,
    private readonly transactions: PrismaTransactions,
    private readonly errors: PrismaErrorsUtils,
  ) {
    super();
  }

  async findCurrentOfUser(userId: string): Promise<MemberAccess | null> {
    const row = await this.prisma.member.findFirst({
      where: { AND: [{ userId }, PRESENT, IN_AN_ORGANIZATION] },
      select: currentMemberSelect,
      orderBy: FIRST_MEMBERSHIP,
    });
    return row && this.mapper.toAccess(row);
  }

  async findInTenant(userId: string, { tenantId }: TenantRef): Promise<MemberAccess | null> {
    const row = await this.prisma.member.findFirst({
      where: { AND: [{ userId, tenantId }, PRESENT] },
      select: currentMemberSelect,
    });
    return row && this.mapper.toAccess(row);
  }

  async meOf(userId: string): Promise<MeView | null> {
    const row = await this.prisma.user.findUnique({ where: { id: userId }, select: meSelect });
    return row && this.mapper.toMe(row);
  }

  async list({ tenantId }: TenantRef): Promise<MemberRecord[]> {
    const rows = await this.prisma.member.findMany({
      where: { tenantId },
      select: memberViewSelect,
      orderBy: [
        { removedAt: { sort: 'asc', nulls: 'first' } },
        { user: { name: 'asc' } },
        { createdAt: 'asc' },
      ],
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  async findRecord({ tenantId }: TenantRef, memberId: string): Promise<MemberRecord | null> {
    const row = await this.prisma.member.findFirst({
      where: { id: memberId, tenantId },
      select: memberViewSelect,
    });
    return row && this.mapper.toRecord(row);
  }

  async findAccount({ tenantId }: TenantRef, memberId: string): Promise<MemberAccount | null> {
    const row = await this.prisma.member.findFirst({
      where: { id: memberId, tenantId },
      select: memberAccountSelect,
    });
    return row && this.mapper.toAccount(row);
  }

  async namesIn({ tenantId }: TenantRef): Promise<OwnerView[]> {
    const rows = await this.prisma.member.findMany({
      where: { tenantId },
      select: ownerViewSelect,
      orderBy: [{ user: { name: 'asc' } }, { createdAt: 'asc' }],
    });
    return rows.map((row) => this.mapper.toOwnerView(row));
  }

  async ownersOf(
    { tenantId }: TenantRef,
    memberIds: readonly string[],
  ): Promise<ReadonlyMap<string, OwnerView>> {
    const rows = await this.prisma.member.findMany({
      where: { tenantId, id: { in: Array.from(new Set(memberIds)) } },
      select: ownerViewSelect,
    });
    return this.mapper.toOwnerViews(rows);
  }

  async isOfOrganization({ tenantId }: TenantRef, memberId: string): Promise<boolean> {
    return (
      (await this.prisma.member.count({
        where: { AND: [{ id: memberId, tenantId }, PRESENT] },
      })) > 0
    );
  }

  async setRole(
    { tenantId }: TenantRef,
    memberId: string,
    role: OrganizationRole,
  ): Promise<number | null> {
    return this.prisma.member
      .updateMany({ where: { AND: [{ id: memberId, tenantId }, PRESENT] }, data: { role } })
      .then((result) => result.count)
      .catch((error: unknown) =>
        this.errors.isTriggerRefusal(error, ORGANIZATION_WITHOUT_ADMIN)
          ? null
          : Promise.reject(error),
      );
  }

  async owners(): Promise<OwnerRef[]> {
    const rows = await this.prisma.member.findMany({
      where: PRESENT,
      select: ownerSelect,
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => this.mapper.toOwner(row));
  }

  async userIdOf({ tenantId, memberId }: OwnerRef): Promise<string | null> {
    const row = await this.prisma.member.findFirst({
      where: { id: memberId, tenantId },
      select: { userId: true },
    });
    return row?.userId ?? null;
  }

  async userIdsOf({ tenantId }: TenantRef, memberIds: readonly string[]): Promise<MemberUser[]> {
    const rows = await this.prisma.member.findMany({
      where: { tenantId, id: { in: Array.from(memberIds) } },
      select: memberUserSelect,
    });
    return rows.map((row) => this.mapper.toMemberUser(row));
  }

  async ownersOfUser(userId: string): Promise<OwnerRef[]> {
    const rows = await this.prisma.member.findMany({
      where: { AND: [PRESENT, { userId }] },
      select: ownerSelect,
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => this.mapper.toOwner(row));
  }

  async countByOrganizationAndRole(): Promise<OrganizationRoleCount[]> {
    const rows = await this.prisma.member.groupBy({
      by: ['tenantId', 'role'],
      where: { AND: [PRESENT, IN_AN_ORGANIZATION] },
      _count: { _all: true },
    });
    return rows.map((row) => this.mapper.toRoleCount(row));
  }

  async inviteeOf({ tenantId }: TenantRef, email: string): Promise<InviteeRecord | null> {
    const row = await this.prisma.member.findFirst({
      where: { AND: [{ tenantId, user: { email } }, PRESENT] },
      select: inviteeSelect,
    });
    return row && this.mapper.toInviteeRecord(row);
  }

  // A person already a member elsewhere is refused (one organization per person), never read as a row
  // that exists.
  async ensure(member: MemberInput): Promise<boolean> {
    return this.prisma.member
      .create({ data: this.mapper.toCreateData(member), select: { id: true } })
      .then(() => true)
      .catch((error: unknown) =>
        this.errors.isUniqueViolation(error) &&
        !this.errors.isUniqueViolationOf(error, ONE_ORGANIZATION_PER_PERSON)
          ? false
          : Promise.reject(error),
      );
  }

  // A member of another organization is refused by PostgreSQL (one organization per person, a partial
  // unique index), and so is a super admin (a trigger, D116), whether the row is new or made a member
  // again.
  async admit(membership: MembershipInput): Promise<string> {
    const { tenantId, userId, role } = membership;
    const client = this.transactions.client();
    const row = await client.member
      .updateMany({
        where: { tenantId, userId, removedAt: { not: null } },
        data: { removedAt: null, role },
      })
      .then(() =>
        client.member.upsert({
          where: { tenantId_userId: { tenantId, userId } },
          create: this.mapper.toAdmissionData(membership),
          update: {},
          select: { id: true },
        }),
      )
      .catch((error: unknown) => Promise.reject(this.admissionRefusalOf(error) ?? error));
    return row.id;
  }

  async admitPersonal(tenant: TenantRef, userId: string): Promise<string> {
    const row = await this.transactions.client().member.create({
      data: this.mapper.toPersonalData(tenant, userId),
      select: { id: true },
    });
    return row.id;
  }

  async findPersonalTenant(userId: string): Promise<TenantRef | null> {
    const row = await this.prisma.member.findFirst({
      where: { AND: [{ userId }, IN_THEIR_OWN_TENANT] },
      select: ownerSelect,
    });
    return row && this.mapper.toTenant(row);
  }

  // What PostgreSQL refusing an admission means, read by the rule that refused it; null for any other
  // failure.
  private admissionRefusalOf(error: unknown): DomainError | null {
    const refusals: readonly [boolean, () => DomainError][] = [
      [
        this.errors.isUniqueViolationOf(error, ONE_ORGANIZATION_PER_PERSON),
        () => new AlreadyInAnOrganization(),
      ],
      [
        this.errors.isTriggerRefusal(error, SUPER_ADMIN_NOT_A_MEMBER),
        () => new SuperAdminNotAMember(),
      ],
    ];
    return refusals.find(([refused]) => refused)?.[1]() ?? null;
  }

  // A part of the transaction open in the call (DeactivationService's), so that the trigger's refusal,
  // read as an answer, leaves it usable.
  async deactivate({ tenantId }: TenantRef, memberId: string, at: Date): Promise<number | null> {
    return this.transactions
      .run(() =>
        this.transactions.client().member.updateMany({
          where: { AND: [{ id: memberId, tenantId }, PRESENT] },
          data: { removedAt: at },
        }),
      )
      .then((result) => result.count)
      .catch((error: unknown) =>
        this.errors.isTriggerRefusal(error, ORGANIZATION_WITHOUT_ADMIN)
          ? null
          : Promise.reject(error),
      );
  }
}
