import type { Prisma } from '../../generated/prisma/client';
import type { openPasswordResetSelect } from '../password-reset.mapper';

export type OpenPasswordResetRow = Prisma.PasswordResetGetPayload<{
  select: typeof openPasswordResetSelect;
}>;
