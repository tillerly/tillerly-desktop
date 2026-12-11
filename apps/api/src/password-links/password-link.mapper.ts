import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { OpenPasswordLinkRow } from './prisma/prisma-password-link.types';
import type { NewPasswordLink, OpenPasswordLink } from './password-links.interface';

export const openPasswordLinkSelect = {
  id: true,
  userId: true,
  user: { select: { email: true } },
} satisfies Prisma.PasswordLinkSelect;

@Injectable()
export class PasswordLinkMapper {
  toWriteData({
    userId,
    tokenHash,
    at,
    expiresAt,
  }: NewPasswordLink): Prisma.PasswordLinkUncheckedCreateInput {
    return { userId, tokenHash, createdAt: at, expiresAt };
  }

  toOpen(row: OpenPasswordLinkRow): OpenPasswordLink {
    return { id: row.id, userId: row.userId, email: row.user.email };
  }

  // Open at `at`: before its end.
  openAt(at: Date): Prisma.PasswordLinkWhereInput {
    return { expiresAt: { gt: at } };
  }
}
