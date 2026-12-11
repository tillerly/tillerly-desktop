import type { Prisma } from '../../generated/prisma/client';
import type { userMutesSelect, workspaceSelect } from '../setting.mapper';

export type WorkspaceRow = Prisma.MemberGetPayload<{ select: typeof workspaceSelect }>;

export type UserMutesRow = Prisma.UserSettingsGetPayload<{ select: typeof userMutesSelect }>;
