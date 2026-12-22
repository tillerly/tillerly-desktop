import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type {
  CredentialChange,
  CredentialData,
  CredentialOwnerColumns,
  CredentialOwnerName,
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
import { NO_OWNER, UNTESTED } from './credentials.constants';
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
  id: true,
  label: true,
  username: true,
  hint: true,
  expiresAt: true,
  status: true,
  statusMessage: true,
  validatedAt: true,
  updatedAt: true,
  secret: true,
} satisfies Prisma.CredentialSelect;

// A credential with who it belongs to: its connector (its id, where it is renewed) or its harness.
export const ownedCredentialSelect = {
  id: true,
  label: true,
  username: true,
  hint: true,
  expiresAt: true,
  status: true,
  statusMessage: true,
  validatedAt: true,
  updatedAt: true,
  connector: { select: { id: true, name: true } },
  harness: { select: { id: true, name: true } },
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
    const connector: CredentialOwnerName = row.connector ?? NO_OWNER;
    const harness: CredentialOwnerName = row.harness ?? NO_OWNER;
    return {
      credential: this.toRecord(row),
      connectorId: connector.id,
      connectorName: connector.name,
      harnessId: harness.id,
      harnessName: harness.name,
    };
  }

  // What saving a credential writes over the one before: its fields, never tested yet.
  toSaved(data: CredentialData): Prisma.CredentialUncheckedUpdateInput {
    return {
      label: data.label,
      username: data.username,
      secret: data.secret,
      hint: data.hint,
      expiresAt: data.expiresAt,
      status: UNTESTED.status,
      statusMessage: UNTESTED.statusMessage,
      validatedAt: UNTESTED.validatedAt,
    };
  }

  // A credential saved for the first time, its owner's two columns and the connector or the harness it
  // is of (`of`): never the owner whole, a member signed in carrying more than its ids.
  toCreated(
    of: CredentialOwnerColumns,
    { tenantId, memberId }: OwnerRef,
    data: CredentialData,
  ): Prisma.CredentialUncheckedCreateInput {
    return {
      connectorId: of.connectorId,
      harnessId: of.harnessId,
      tenantId,
      memberId,
      label: data.label,
      username: data.username,
      secret: data.secret,
      hint: data.hint,
      expiresAt: data.expiresAt,
      status: UNTESTED.status,
      statusMessage: UNTESTED.statusMessage,
      validatedAt: UNTESTED.validatedAt,
    };
  }

  // A credential sealed and not stored, as a test reads it (D223): no id — nothing records on it —, never
  // tested, its secret the ciphertext that will be stored if the test lets it.
  toCandidate(data: CredentialData, now: Date): StoredCredential {
    return {
      id: '',
      label: data.label,
      username: data.username,
      hint: data.hint,
      expiresAt: data.expiresAt,
      status: UNTESTED.status,
      statusMessage: UNTESTED.statusMessage,
      validatedAt: UNTESTED.validatedAt,
      updatedAt: now,
      encryptedSecret: data.secret,
    };
  }

  toStored(row: StoredCredentialRow): StoredCredential {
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
      encryptedSecret: row.secret,
    };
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
