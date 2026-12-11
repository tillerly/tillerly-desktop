import type { Prisma } from '../../generated/prisma/client';
import type {
  memberRunnerSelect,
  openPairingSelect,
  pairedRunnerSelect,
  pairingClaimSelect,
  tokenRunnerSelect,
} from '../runner.mapper';

export type PairedRunnerRow = Prisma.RunnerGetPayload<{ select: typeof pairedRunnerSelect }>;
export type MemberRunnerRow = Prisma.MemberGetPayload<{ select: typeof memberRunnerSelect }>;
export type TokenRunnerRow = Prisma.RunnerGetPayload<{ select: typeof tokenRunnerSelect }>;
export type OpenPairingRow = Prisma.RunnerPairingGetPayload<{ select: typeof openPairingSelect }>;
export type PairingClaimRow = Prisma.RunnerPairingGetPayload<{
  select: typeof pairingClaimSelect;
}>;
