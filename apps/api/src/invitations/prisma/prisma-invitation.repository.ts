import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import type { TenantRef } from '../../tenancy/tenancy.interface';
import type { OrganizationCount } from '../../organizations/organizations.interface';
import {
  InvitationMapper,
  invitationOfferSelect,
  invitationRecordSelect,
  invitationSealedSelect,
  invitationViewSelect,
} from '../invitation.mapper';
import { InvitationRepository } from '../invitation.repository';
import type {
  InvitationOfferRecord,
  InvitationRecord,
  NewInvitation,
  SealedInvitation,
} from '../invitations.interface';
import type { InvitationView } from '../invitations.types';

// The invitations in PostgreSQL (D41–D43): one written, its expired predecessor closed first; the
// open ones of an organization, counted by organization, of an email; one read by its token's hash,
// its offer before signing in, revoked, accepted while still open.
@Injectable()
export class PrismaInvitationRepository extends InvitationRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: InvitationMapper,
    private readonly errors: PrismaErrorsUtils,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  // An expired invitation for the email gives way first, closed as revoked: the unique open
  // invitation per organization and email counts neither its acceptance nor its expiry, and an
  // expired one would otherwise hold the email for ever. A second open one is refused by that index:
  // its collision is read once the transaction rolled back.
  async create(invitation: NewInvitation, at: Date): Promise<InvitationView | null> {
    const { organizationId, email } = invitation;
    return this.transactions
      .run(async () => {
        const tx = this.transactions.client();
        await tx.invitation.updateMany({
          where: { AND: [{ organizationId, email }, this.mapper.expiredAt(at)] },
          data: { revokedAt: at },
        });
        return tx.invitation.create({
          data: this.mapper.toCreateData(invitation),
          select: invitationViewSelect,
        });
      })
      .then((row) => this.mapper.toView(row))
      .catch((error: unknown) =>
        this.errors.isUniqueViolation(error) ? null : Promise.reject(error),
      );
  }

  async listOpen({ tenantId }: TenantRef, at: Date): Promise<InvitationView[]> {
    const rows = await this.prisma.invitation.findMany({
      where: { AND: [{ organizationId: tenantId }, this.mapper.openAt(at)] },
      select: invitationViewSelect,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.mapper.toView(row));
  }

  async countOpenByOrganization(at: Date): Promise<OrganizationCount[]> {
    const rows = await this.prisma.invitation.groupBy({
      by: ['organizationId'],
      where: this.mapper.openAt(at),
      _count: { _all: true },
    });
    return rows.map((row) => this.mapper.toOrganizationCount(row));
  }

  async findOpenOfEmail(
    { tenantId }: TenantRef,
    email: string,
    at: Date,
  ): Promise<InvitationView | null> {
    const row = await this.prisma.invitation.findFirst({
      where: { AND: [{ organizationId: tenantId, email }, this.mapper.openAt(at)] },
      select: invitationViewSelect,
    });
    return row && this.mapper.toView(row);
  }

  async findOpenSealed(
    { tenantId }: TenantRef,
    id: string,
    at: Date,
  ): Promise<SealedInvitation | null> {
    const row = await this.prisma.invitation.findFirst({
      where: { AND: [{ id, organizationId: tenantId }, this.mapper.openAt(at)] },
      select: invitationSealedSelect,
    });
    return row && this.mapper.toSealed(row);
  }

  async revoke({ tenantId }: TenantRef, id: string, at: Date): Promise<number> {
    const { count } = await this.prisma.invitation.updateMany({
      where: { AND: [{ id, organizationId: tenantId }, this.mapper.openAt(at)] },
      data: { revokedAt: at },
    });
    return count;
  }

  async findByTokenHash(hash: string): Promise<InvitationRecord | null> {
    const row = await this.prisma.invitation.findUnique({
      where: { tokenHash: hash },
      select: invitationRecordSelect,
    });
    return row && this.mapper.toRecord(row);
  }

  async findOfferByTokenHash(hash: string): Promise<InvitationOfferRecord | null> {
    const row = await this.prisma.invitation.findUnique({
      where: { tokenHash: hash },
      select: invitationOfferSelect,
    });
    return row && this.mapper.toOfferRecord(row);
  }

  // The invitation's open state is in the `where` of its write: of two acceptances, or an
  // acceptance and a revocation, one matches.
  async markAccepted(id: string, at: Date): Promise<number> {
    const { count } = await this.transactions.client().invitation.updateMany({
      where: { AND: [{ id }, this.mapper.openAt(at)] },
      data: { acceptedAt: at },
    });
    return count;
  }
}
