import type { Prisma } from '../../generated/prisma/client';
import type { openOneTimeCodeSelect } from '../one-time-code.mapper';

export type OpenOneTimeCodeRow = Prisma.OneTimeCodeGetPayload<{
  select: typeof openOneTimeCodeSelect;
}>;
