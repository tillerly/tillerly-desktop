import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { LiveSignInRow } from './prisma/prisma-sign-in.types';
import { USER_KIND_ROLE } from '../users/users.constants';
import { SIGN_IN_LIVES, SIGN_IN_TOUCH_MS } from './sign-ins.constants';
import type { LiveSignIn, NewSignIn, SignInLife } from './sign-ins.interface';
import type { SignInKind } from './sign-ins.types';

// A sign-in between its row and the service (D115, D116, D175): what is written, what a live one
// reads, and its life as conditions of the database — live, ended and stale at a moment, by its kind
// and its user's (`SIGN_IN_LIVES`).
export const liveSignInSelect = {
  id: true,
  userId: true,
  lastUsedAt: true,
} satisfies Prisma.SignInSelect;

@Injectable()
export class SignInMapper {
  toCreateData({
    userId,
    tokenHash,
    client,
    at,
    expiresAt,
  }: NewSignIn): Prisma.SignInUncheckedCreateInput {
    return {
      userId,
      tokenHash,
      kind: client.kind,
      deviceName: client.deviceName,
      createdAt: at,
      lastUsedAt: at,
      expiresAt,
    };
  }

  toLive(row: LiveSignInRow): LiveSignIn {
    return { id: row.id, userId: row.userId, lastUsedAt: row.lastUsedAt };
  }

  // A sign-in of this kind running at `at`: before its end, and used within the idle time of its kind
  // and its user's — a person's browser 7 days, their desktop 30, a super admin's 30 minutes.
  // One condition per row of SIGN_IN_LIVES of the kind.
  liveAt(kind: SignInKind, at: Date): Prisma.SignInWhereInput {
    return {
      kind,
      expiresAt: { gt: at },
      OR: SIGN_IN_LIVES.filter((life) => life.kind === kind).map((life) => ({
        user: { platformRole: USER_KIND_ROLE[life.user] },
        lastUsedAt: { gt: this.idleSince(life, at) },
      })),
    };
  }

  // Ended at `at`: past its end, or unused for the idle time of its kind and its user's.
  endedAt(at: Date): Prisma.SignInWhereInput {
    const pastItsEnd: Prisma.SignInWhereInput[] = [{ expiresAt: { lte: at } }];
    return {
      OR: pastItsEnd.concat(
        SIGN_IN_LIVES.map((life) => ({
          kind: life.kind,
          user: { platformRole: USER_KIND_ROLE[life.user] },
          lastUsedAt: { lte: this.idleSince(life, at) },
        })),
      ),
    };
  }

  private idleSince(life: SignInLife, at: Date): Date {
    return new Date(at.getTime() - life.idleMs);
  }

  // Last used more than a minute before `at`: its use is written again.
  staleAt(at: Date): Prisma.SignInWhereInput {
    return { lastUsedAt: { lt: new Date(at.getTime() - SIGN_IN_TOUCH_MS) } };
  }
}
