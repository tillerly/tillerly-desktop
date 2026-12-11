import type { Prisma } from '../../generated/prisma/client';
import type {
  credentialSelect,
  ownedCredentialSelect,
  storedCredentialSelect,
} from '../credential.mapper';

export type CredentialRow = Prisma.CredentialGetPayload<{ select: typeof credentialSelect }>;

export type StoredCredentialRow = Prisma.CredentialGetPayload<{
  select: typeof storedCredentialSelect;
}>;

export type OwnedCredentialRow = Prisma.CredentialGetPayload<{
  select: typeof ownedCredentialSelect;
}>;
