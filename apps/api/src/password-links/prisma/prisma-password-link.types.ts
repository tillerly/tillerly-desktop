import type { Prisma } from '../../generated/prisma/client';
import type { openPasswordLinkSelect } from '../password-link.mapper';

export type OpenPasswordLinkRow = Prisma.PasswordLinkGetPayload<{
  select: typeof openPasswordLinkSelect;
}>;
