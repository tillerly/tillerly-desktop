import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { OpenRegistrationRow } from './prisma/prisma-registration.types';
import type { NewRegistration, OpenRegistration } from './registrations.interface';

export const openRegistrationSelect = {
  id: true,
  email: true,
  name: true,
  passwordHash: true,
} satisfies Prisma.RegistrationSelect;

// A registration's row and the records of the code, both ways.
@Injectable()
export class RegistrationMapper {
  toOpen(row: OpenRegistrationRow): OpenRegistration {
    return { id: row.id, email: row.email, name: row.name, passwordHash: row.passwordHash };
  }

  // A registration made or replaced: its code new, no try yet.
  toSaveData(registration: NewRegistration): Prisma.RegistrationCreateInput {
    return {
      email: registration.email,
      name: registration.name,
      passwordHash: registration.passwordHash,
      codeHash: registration.codeHash,
      tries: 0,
      expiresAt: registration.expiresAt,
    };
  }
}
