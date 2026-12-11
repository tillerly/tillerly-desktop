import type { Prisma } from '../../generated/prisma/client';
import type { userCredentialsSelect, userProfileSelect } from '../user.mapper';

export type UserProfileRow = Prisma.UserGetPayload<{ select: typeof userProfileSelect }>;

export type UserCredentialsRow = Prisma.UserGetPayload<{ select: typeof userCredentialsSelect }>;
