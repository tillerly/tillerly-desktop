import type { Prisma } from '../../generated/prisma/client';
import type {
  answeredPermissionSelect,
  permissionRequestSelect,
} from '../permission-request.mapper';

export type PermissionRequestRow = Prisma.PermissionRequestGetPayload<{
  select: typeof permissionRequestSelect;
}>;

export type AnsweredPermissionRow = Prisma.PermissionRequestGetPayload<{
  select: typeof answeredPermissionSelect;
}>;
