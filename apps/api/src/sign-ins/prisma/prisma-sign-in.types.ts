import type { Prisma } from '../../generated/prisma/client';
import type { liveSignInSelect } from '../sign-in.mapper';

export type LiveSignInRow = Prisma.SignInGetPayload<{ select: typeof liveSignInSelect }>;
