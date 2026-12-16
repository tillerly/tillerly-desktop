import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type {
  MemberRunnerRecord,
  NewPairingRequest,
  OpenPairing,
  PairingApproval,
  PairingClaim,
  RunnerOfToken,
  RunnerViewFacts,
  RunnerRecord,
  RunnerVersions,
} from './runners.interface';
import type {
  MemberRunnerRow,
  OpenPairingRow,
  PairedRunnerRow,
  PairingClaimRow,
  TokenRunnerRow,
} from './prisma/prisma-runner.types';
import type { MemberRunnerView, PairingRequestView, RunnerView } from './runners.types';

// The Runners' rows and the pairings to what the service holds and what Settings › This machine and
// Settings › Teams read: the columns each read selects, the records, the views, the rows written.
export const pairedRunnerSelect = {
  id: true,
  userId: true,
  name: true,
  pairedAt: true,
  lastSeenAt: true,
  version: true,
  protocolVersion: true,
} satisfies Prisma.RunnerSelect;

export const tokenRunnerSelect = {
  id: true,
  name: true,
  userId: true,
  revokedAt: true,
} satisfies Prisma.RunnerSelect;

export const openPairingSelect = {
  id: true,
  name: true,
  createdAt: true,
} satisfies Prisma.RunnerPairingSelect;

export const pairingClaimSelect = {
  id: true,
  runner: { select: { id: true, userId: true, name: true } },
} satisfies Prisma.RunnerPairingSelect;

// A Runner not revoked: every row of runners is a paired Runner (D75).
export const PAIRED: Prisma.RunnerWhereInput = { revokedAt: null };

// A member of a tenant, and their person's Runner not revoked (Settings › Teams).
export const memberRunnerSelect = {
  id: true,
  user: { select: { runners: { where: PAIRED, select: pairedRunnerSelect } } },
} satisfies Prisma.MemberSelect;

@Injectable()
export class RunnerMapper {
  toRecord(row: PairedRunnerRow): RunnerRecord {
    return {
      id: row.id,
      userId: row.userId,
      name: row.name,
      pairedAt: row.pairedAt,
      lastSeenAt: row.lastSeenAt,
      version: row.version,
      protocolVersion: row.protocolVersion,
    };
  }

  toView(runner: RunnerRecord, facts: RunnerViewFacts): RunnerView {
    return {
      name: runner.name,
      online: facts.online,
      state: facts.state,
      lastSeenAt: runner.lastSeenAt?.toISOString() ?? null,
      pairedAt: runner.pairedAt.toISOString(),
      runningSessions: facts.runningSessions,
      version: runner.version,
      outdated: facts.outdated,
    };
  }

  toMemberView(runner: RunnerRecord, online: boolean): MemberRunnerView {
    return {
      name: runner.name,
      online,
      lastSeenAt: runner.lastSeenAt?.toISOString() ?? null,
    };
  }

  toVersionsData({
    version,
    protocolVersion,
    capabilities,
  }: RunnerVersions): Prisma.RunnerUpdateManyMutationInput {
    return { version, protocolVersion, capabilities: Array.from(capabilities) };
  }

  // The member's person's Runner not revoked: one at most (runners_one_paired_per_user).
  toMemberRunners(row: MemberRunnerRow): MemberRunnerRecord[] {
    return row.user.runners.map((runner) => ({ memberId: row.id, runner: this.toRecord(runner) }));
  }

  toRunnerOfToken(row: TokenRunnerRow): RunnerOfToken {
    return {
      runner: { runnerId: row.id, userId: row.userId, name: row.name },
      revokedAt: row.revokedAt,
    };
  }

  toOpenPairing(row: OpenPairingRow): OpenPairing {
    return { id: row.id, name: row.name, askedAt: row.createdAt };
  }

  toPairingRequestView({ name, askedAt }: OpenPairing): PairingRequestView {
    return { name, askedAt: askedAt.toISOString() };
  }

  // Approved once its member's approval linked it to the Runner it made.
  toClaim({ id, runner }: PairingClaimRow): PairingClaim {
    return {
      pairingId: id,
      state: runner === null ? 'pending' : 'approved',
      runner: runner && { runnerId: runner.id, userId: runner.userId, name: runner.name },
    };
  }

  toPairingRequestData({
    name,
    codeHash,
    secretHash,
    expiresAt,
  }: NewPairingRequest): Prisma.RunnerPairingUncheckedCreateInput {
    return { name, codeHash, secretHash, expiresAt };
  }

  toRunnerData({ pairing, userId, at }: PairingApproval): Prisma.RunnerUncheckedCreateInput {
    return { userId, name: pairing.name, pairedAt: at };
  }

  // A pairing not approved yet, still valid at that time.
  openPairingWhere(at: Date): Prisma.RunnerPairingWhereInput {
    return { runnerId: null, expiresAt: { gt: at } };
  }
}
