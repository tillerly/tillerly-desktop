import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { OpenPasswordLinkRow } from './prisma/prisma-password-link.types';
import type { NewPasswordLink, OpenPasswordLink } from './password-links.interface';

// A password link between its row and the service (D115): what an open link reads — whose it is and
// their email —, what is written, and when a link is open: before its end.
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
