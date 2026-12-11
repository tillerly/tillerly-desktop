import type { Prisma } from '../../generated/prisma/client';
import type {
  harnessBinarySelectOf,
  harnessConfigurationSelect,
  harnessSelectOf,
  harnessMachineSelectOf,
  harnessRefSelect,
  modelRefSelect,
  userHarnessSelect,
} from '../harness.mapper';

export type HarnessMachineRow = Prisma.HarnessGetPayload<{
  select: ReturnType<typeof harnessMachineSelectOf>;
}>;

export type HarnessRow = Prisma.HarnessGetPayload<{ select: ReturnType<typeof harnessSelectOf> }>;

export type HarnessConfigurationRow = Prisma.HarnessConfigurationGetPayload<{
  select: typeof harnessConfigurationSelect;
}>;

export type UserHarnessRow = Prisma.UserHarnessGetPayload<{ select: typeof userHarnessSelect }>;

export type HarnessBinaryRow = Prisma.HarnessGetPayload<{
  select: ReturnType<typeof harnessBinarySelectOf>;
}>;

export type HarnessRefRow = Prisma.HarnessGetPayload<{ select: typeof harnessRefSelect }>;

export type ModelRefRow = Prisma.ModelGetPayload<{ select: typeof modelRefSelect }>;
