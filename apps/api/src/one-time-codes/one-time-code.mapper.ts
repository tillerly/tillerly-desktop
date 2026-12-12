import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { OpenOneTimeCodeRow } from './prisma/prisma-one-time-code.types';
import type {
  NewOneTimeCode,
  OpenOneTimeCode,
  RegistrationDetails,
} from './one-time-codes.interface';

export const openOneTimeCodeSelect = {
  id: true,
  purpose: true,
  email: true,
  name: true,
  passwordHash: true,
} satisfies Prisma.OneTimeCodeSelect;

// A code's row and its records, both ways.
@Injectable()
export class OneTimeCodeMapper {
  toOpen(row: OpenOneTimeCodeRow): OpenOneTimeCode {
    return { id: row.id, purpose: row.purpose, email: row.email, details: this.detailsOf(row) };
  }

  // A code made or replaced: new, no try yet; a reset's name and password's hash null.
  toSaveData(code: NewOneTimeCode): Prisma.OneTimeCodeCreateInput {
    return {
      purpose: code.purpose,
      email: code.email,
      name: code.details?.name ?? null,
      passwordHash: code.details?.passwordHash ?? null,
      codeHash: code.codeHash,
      tries: 0,
      expiresAt: code.expiresAt,
    };
  }

  // A registration's details, both columns or neither (one_time_codes_details_by_purpose).
  private detailsOf(row: OpenOneTimeCodeRow): RegistrationDetails | null {
    return row.name === null || row.passwordHash === null
      ? null
      : { name: row.name, passwordHash: row.passwordHash };
  }
}
