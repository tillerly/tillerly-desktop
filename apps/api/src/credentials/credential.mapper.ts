import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type {
  CredentialChange,
  CredentialRecord,
  OwnedCredential,
  StoredCredential,
} from './credentials.interface';
import type { CredentialUpdateBody, CredentialSummary } from './credentials.types';
import type {
  CredentialRow,
  OwnedCredentialRow,
  StoredCredentialRow,
} from './prisma/prisma-credential.types';
import { CredentialExpiryUtils } from './utils/credential-expiry.utils';

// The credentials' mapper: what a view reads of a credential, never its secret, and apart from it
// what the code that uses one reads, the secret still encrypted; a row reshaped into each.
//
// Everything a view reads of a credential: the secret is not among it.
export const credentialSelect = {
  id: true,
  label: true,
  username: true,
  hint: true,
  expiresAt: true,
  status: true,
  statusMessage: true,
  validatedAt: true,
  updatedAt: true,
} satisfies Prisma.CredentialSelect;

// What the code that uses a credential reads: the secret too, still encrypted.
export const storedCredentialSelect = {
  ...credentialSelect,
  secret: true,
} satisfies Prisma.CredentialSelect;

export const ownedCredentialSelect = {
  ...credentialSelect,
  connector: { select: { name: true } },
  harness: { select: { name: true } },
} satisfies Prisma.CredentialSelect;

@Injectable()
export class CredentialMapper {
  constructor(private readonly expiry: CredentialExpiryUtils) {}

  toRecord(row: CredentialRow): CredentialRecord {
    return {
      id: row.id,
      label: row.label,
      username: row.username,
      hint: row.hint,
      expiresAt: row.expiresAt,
      status: row.status,
      statusMessage: row.statusMessage,
      validatedAt: row.validatedAt,
      updatedAt: row.updatedAt,
    };
  }

  toOwned(row: OwnedCredentialRow): OwnedCredential {
    const { connector, harness, ...credential } = row;
    return {
      credential: this.toRecord(credential),
      connectorName: connector?.name ?? null,
      harnessName: harness?.name ?? null,
    };
  }

  toStored(row: StoredCredentialRow): StoredCredential {
    return { ...this.toRecord(row), encryptedSecret: row.secret };
  }

  toSummary(credential: CredentialRecord, now: Date): CredentialSummary {
    return {
      id: credential.id,
      label: credential.label,
      username: credential.username,
      hint: credential.hint,
      expiresAt: credential.expiresAt?.toISOString() ?? null,
      expiry: this.expiry.of({ expiresAt: credential.expiresAt, now }),
      status: credential.status,
      statusMessage: credential.statusMessage,
      validatedAt: credential.validatedAt?.toISOString() ?? null,
      updatedAt: credential.updatedAt.toISOString(),
    };
  }

  // An absent expiry leaves it as it is; null removes it; a day is its last valid moment.
  toChange(input: CredentialUpdateBody): CredentialChange {
    return {
      label: input.label,
      username: input.username,
      expiresAt: input.expiresAt === undefined ? undefined : this.expiresAtOf(input.expiresAt),
    };
  }

  expiresAtOf(day: string | null | undefined): Date | null {
    return day ? this.expiry.endOfDay(day) : null;
  }
}
