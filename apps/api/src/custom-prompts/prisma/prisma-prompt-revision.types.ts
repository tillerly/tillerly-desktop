import type { Prisma } from '../../generated/prisma/client';
import type { promptRevisionSelect } from '../prompt-revision.mapper';

export type PromptRevisionRow = Prisma.PromptRevisionGetPayload<{
  select: typeof promptRevisionSelect;
}>;
