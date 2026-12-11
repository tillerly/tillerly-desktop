import type { Prisma } from '../../generated/prisma/client';
import type { openRegistrationSelect } from '../registration.mapper';

export type OpenRegistrationRow = Prisma.RegistrationGetPayload<{
  select: typeof openRegistrationSelect;
}>;
