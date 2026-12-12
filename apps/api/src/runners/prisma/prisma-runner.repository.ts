import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import type { TenantRef } from '../../tenancy/tenancy.interface';
import { RunnerRepository } from '../runner.repository';
import {
  memberRunnerSelect,
  openPairingSelect,
  PAIRED,
  pairedRunnerSelect,
  pairingClaimSelect,
  RunnerMapper,
  tokenRunnerSelect,
} from '../runner.mapper';
import { assertAffected } from '../../common/assert';
import { APPROVED, ONE_PAIRED_PER_USER } from '../runners.constants';
import { PairingCodeRefused } from '../runners.errors';
import type {
  MemberRunnerRecord,
  NewPairingRequest,
  OpenPairing,
  PairingApproval,
  PairingClaim,
  PairingRenewal,
  RunnerOfToken,
  RunnerVersions,
  RunnerRecord,
  TokenIssue,
} from '../runners.interface';
import type { ApprovalOutcome } from '../runners.types';

// The people's Runners and the pairings Runners ask for, in PostgreSQL (`runners`,
// `runner_pairings`): every row of `runners` a paired Runner until revoked, its token kept hashed.
//
// PostgreSQL holds the invariants: one Runner not revoked per person
// (`runners_one_paired_per_user`) and one Runner per pairing, never a read before the write.
@Injectable()
export class PrismaRunnerRepository extends RunnerRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: RunnerMapper,
    private readonly transactions: PrismaTransactions,
    private readonly errors: PrismaErrorsUtils,
  ) {
    super();
  }

  async findPaired(userId: string): Promise<RunnerRecord | null> {
    const row = await this.prisma.runner.findFirst({
      where: { AND: [PAIRED, { userId }] },
      select: pairedRunnerSelect,
    });
    return row && this.mapper.toRecord(row);
  }

  // The tenant's members still there whose person has a Runner paired, in one statement.
  async pairedOfMembers({ tenantId }: TenantRef): Promise<MemberRunnerRecord[]> {
    const rows = await this.prisma.member.findMany({
      where: { tenantId, removedAt: null, user: { runners: { some: PAIRED } } },
      select: memberRunnerSelect,
    });
    return rows.flatMap((row) => this.mapper.toMemberRunners(row));
  }

  // Read from the runs' table, which Runs writes: a count, never a write — every tenant's runs of the
  // person's members.
  async countRunning(userId: string): Promise<number> {
    return this.prisma.run.count({ where: { member: { userId }, status: 'running' } });
  }

  // An approved pairing whose Runner never claimed its token goes too: that Runner stays paired with
  // no token, and its person pairs again.
  async requestPairing(request: NewPairingRequest): Promise<void> {
    await this.transactions.run(async () => {
      const tx = this.transactions.client();
      await tx.runnerPairing.deleteMany({ where: { expiresAt: { lte: request.at } } });
      await tx.runnerPairing.create({
        data: this.mapper.toPairingRequestData(request),
        select: { id: true },
      });
    });
  }

  async findOpenPairing(codeHash: string, at: Date): Promise<OpenPairing | null> {
    const row = await this.prisma.runnerPairing.findFirst({
      where: { AND: [this.mapper.openPairingWhere(at), { codeHash }] },
      select: openPairingSelect,
    });
    return row && this.mapper.toOpenPairing(row);
  }

  async revokePaired(userId: string, at: Date): Promise<number> {
    const { count } = await this.transactions.client().runner.updateMany({
      where: { AND: [PAIRED, { userId }] },
      data: { revokedAt: at },
    });
    return count;
  }

  // The unique index runners_one_paired_per_user refuses the Runner while the person's previous one
  // is not revoked — not asked to be replaced, or paired by another approval at the same moment —: the
  // write is a part of the open transaction (a savepoint), so that its refusal is read as another
  // machine paired and the transaction goes on. The pairing is linked only while still open, so that
  // two approvals of one code make one Runner: the other is refused PAIRING_CODE_REFUSED, its Runner
  // undone with its part.
  async approvePairing(approval: PairingApproval): Promise<ApprovalOutcome> {
    return this.transactions
      .run(async () => {
        const client = this.transactions.client();
        const { id } = await client.runner.create({
          data: this.mapper.toRunnerData(approval),
          select: { id: true },
        });
        const { count } = await client.runnerPairing.updateMany({
          where: { AND: [this.mapper.openPairingWhere(approval.at), { id: approval.pairing.id }] },
          data: { runnerId: id },
        });
        assertAffected(count, () => new PairingCodeRefused());
        return APPROVED;
      })
      .catch((error: unknown) => this.anotherPairedOf(error));
  }

  async renewPairing({ secretHash, at, expiresAt }: PairingRenewal): Promise<PairingClaim | null> {
    const valid = { secretHash, expiresAt: { gt: at } };
    await this.prisma.runnerPairing.updateMany({ where: valid, data: { expiresAt } });
    const row = await this.prisma.runnerPairing.findFirst({
      where: valid,
      select: pairingClaimSelect,
    });
    return row && this.mapper.toClaim(row);
  }

  async issueToken({ runnerId, tokenHash }: TokenIssue): Promise<number> {
    const client = this.transactions.client();
    const { count } = await client.runner.updateMany({
      where: { AND: [PAIRED, { id: runnerId, tokenHash: null }] },
      data: { tokenHash },
    });
    await client.runnerPairing.deleteMany({ where: { runnerId } });
    return count;
  }

  async findByTokenHash(tokenHash: string): Promise<RunnerOfToken | null> {
    const row = await this.prisma.runner.findUnique({
      where: { tokenHash },
      select: tokenRunnerSelect,
    });
    return row && this.mapper.toRunnerOfToken(row);
  }

  async seen(runnerId: string, at: Date): Promise<void> {
    await this.prisma.runner.updateMany({ where: { id: runnerId }, data: { lastSeenAt: at } });
  }

  async recordVersions(runnerId: string, versions: RunnerVersions): Promise<void> {
    await this.prisma.runner.updateMany({
      where: { id: runnerId },
      data: this.mapper.toVersionsData(versions),
    });
  }

  async lastSeenOf(userId: string): Promise<Date | null> {
    return (await this.findPaired(userId))?.lastSeenAt ?? null;
  }

  // Another machine of the person's still paired is the outcome its index names; any other failure is
  // the write's own.
  private anotherPairedOf(error: unknown): Promise<ApprovalOutcome> {
    return this.errors.isUniqueViolationOf(error, ONE_PAIRED_PER_USER)
      ? Promise.resolve('another_paired')
      : Promise.reject(error);
  }
}
