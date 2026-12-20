import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import {
  CredentialMapper,
  ownedCredentialSelect,
  storedCredentialSelect,
} from '../credential.mapper';
import { CredentialRepository } from '../credential.repository';
import type {
  CredentialChange,
  CredentialData,
  CredentialValidation,
  OwnedCredential,
  StoredCredential,
} from '../credentials.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// The Prisma implementation of `CredentialRepository`: a connector's or a harness's credential
// saved (its health reset), updated and deleted; every credential of a member deactivated, in the
// transaction open in the call (`deleteAllOf`); a test's outcome recorded only while the
// credential holds the secret tested (`recordValidation`).
@Injectable()
export class PrismaCredentialRepository extends CredentialRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: CredentialMapper,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  async saveForConnector(
    connectorId: string,
    data: CredentialData,
    { tenantId, memberId }: OwnerRef,
  ): Promise<void> {
    const row = { ...data, status: 'unknown' as const, statusMessage: null, validatedAt: null };
    await this.prisma.credential.upsert({
      where: { connectorId },
      create: { connectorId, tenantId, memberId, ...row },
      update: row,
    });
  }

  // The owner's two columns, never the owner spread: a member signed in carries more than its ids.
  async saveForHarness(
    harnessId: string,
    data: CredentialData,
    { tenantId, memberId }: OwnerRef,
  ): Promise<void> {
    const row = { ...data, status: 'unknown' as const, statusMessage: null, validatedAt: null };
    await this.prisma.credential.upsert({
      where: { harnessId_memberId: { harnessId, memberId } },
      create: { harnessId, tenantId, memberId, ...row },
      update: row,
    });
  }

  async update({ memberId }: OwnerRef, id: string, change: CredentialChange): Promise<number> {
    const { count } = await this.prisma.credential.updateMany({
      where: { id, memberId },
      data: change,
    });
    return count;
  }

  async delete({ memberId }: OwnerRef, id: string): Promise<number> {
    const { count } = await this.prisma.credential.deleteMany({ where: { id, memberId } });
    return count;
  }

  // In the transaction open in this call, if any: a connector moved to another origin loses its
  // credential with the move.
  async deleteForConnector(connectorId: string): Promise<void> {
    await this.transactions.client().credential.deleteMany({ where: { connectorId } });
  }

  async deleteForHarness(harnessId: string, { memberId }: OwnerRef): Promise<void> {
    await this.prisma.credential.deleteMany({ where: { harnessId, memberId } });
  }

  async deleteAllOf({ tenantId, memberId }: OwnerRef): Promise<void> {
    await this.transactions.client().credential.deleteMany({ where: { tenantId, memberId } });
  }

  async recordValidation(
    { credential, status, message }: CredentialValidation,
    at: Date,
  ): Promise<void> {
    await this.prisma.credential.updateMany({
      where: { id: credential.id, secret: credential.encryptedSecret },
      data: { status, statusMessage: message, validatedAt: at },
    });
  }

  async withOwners({ memberId }: OwnerRef): Promise<OwnedCredential[]> {
    const rows = await this.prisma.credential.findMany({
      where: { memberId },
      select: ownedCredentialSelect,
    });
    return rows.map((row) => this.mapper.toOwned(row));
  }

  async findStoredForHarness(
    harnessId: string,
    { memberId }: OwnerRef,
  ): Promise<StoredCredential | null> {
    const row = await this.prisma.credential.findUnique({
      where: { harnessId_memberId: { harnessId, memberId } },
      select: storedCredentialSelect,
    });
    return row && this.mapper.toStored(row);
  }
}
