import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { OpenPasswordResetRow } from './prisma/prisma-password-reset.types';
import type { NewPasswordReset, OpenPasswordReset } from './password-resets.interface';

export const openPasswordResetSelect = { id: true } satisfies Prisma.PasswordResetSelect;

// A reset's row and the records of its code, both ways.
@Injectable()
export class PasswordResetMapper {
  toOpen(row: OpenPasswordResetRow): OpenPasswordReset {
    return { id: row.id };
  }

  // A reset made or replaced: its code new, no try yet.
  toSaveData(reset: NewPasswordReset): Prisma.PasswordResetUncheckedCreateInput {
    return { userId: reset.userId, codeHash: reset.codeHash, tries: 0, expiresAt: reset.expiresAt };
  }
}
