import type { Prisma } from '../../../generated/prisma/client';
import type {
  answeredActionSelect,
  askedActionSelect,
  humanActionSelect,
  stopSelect,
} from '../human-action.mapper';

export type HumanActionRow = Prisma.HumanActionGetPayload<{ select: typeof humanActionSelect }>;

export type StopRow = Prisma.HumanActionGetPayload<{ select: typeof stopSelect }>;

export type StopQuestionRow = StopRow['questions'][number];

export type AskedActionRow = Prisma.HumanActionGetPayload<{ select: typeof askedActionSelect }>;

export type AnsweredActionRow = Prisma.HumanActionGetPayload<{
  select: typeof answeredActionSelect;
}>;
