import type { HealthStatus } from '../common/common.types';
import type { AuthScheme } from '../connectors/connectors.types';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { CredentialInputBody, CredentialSecret } from './credentials.types';

// A credential as the views read it: everything but the secret.
export interface CredentialRecord {
  id: string;
  label: string;
  username: string | null;
  hint: string;
  expiresAt: Date | null;
  status: HealthStatus;
  statusMessage: string | null;
  validatedAt: Date | null;
  updatedAt: Date;
}

// A credential as the code that uses it reads it: with its secret, still encrypted.
export interface StoredCredential extends CredentialRecord {
  encryptedSecret: string;
}

// What saving a credential writes.
export interface CredentialData {
  label: string;
  username: string | null;
  secret: string;
  hint: string;
  expiresAt: Date | null;
}

export interface CredentialChange {
  label?: string;
  username?: string;
  expiresAt?: Date | null;
}

// The outcome of a test, recorded only while the credential still holds the secret the test read:
// a credential saved again meanwhile keeps the outcome of its own test.
export interface CredentialValidation {
  credential: Pick<StoredCredential, 'id' | 'encryptedSecret'>;
  status: HealthStatus;
  message: string;
}

export interface CredentialSecretFacts {
  scheme: AuthScheme;
  input: CredentialInputBody;
}

export interface SecretShape {
  secret: CredentialSecret;
  shown: string;
}

// A secret ready to be encrypted, and what the dashboard shows of it.
export interface SealedSecret {
  secret: CredentialSecret;
  hint: string;
}

export interface CredentialProblemInput {
  connectorName: string;
  credential: CredentialRecord | null;
  // A refused credential blocks the runs, but not a new check: the check is how it gets cleared.
  includeRefusal: boolean;
  now: Date;
}

export interface CredentialProblemFacts {
  connectorName: string;
  credential: CredentialRecord | null;
  includeRefusal: boolean;
  // The day the credential expired, when it did.
  expiredOn: string | null;
}

// A credential and who it belongs to: a connector — its id, where it is renewed — or a harness.
export interface OwnedCredential {
  credential: CredentialRecord;
  connectorId: string | null;
  connectorName: string | null;
  harnessId: string | null;
  harnessName: string | null;
}

// A connector or a harness a credential is of, by its id and its name; none of either, both null.
export interface CredentialOwnerName {
  id: string | null;
  name: string | null;
}

// What a credential is of: a connector's or a harness's, exactly one (credentials_of_one_owner).
export interface CredentialOwnerColumns {
  connectorId: string | null;
  harnessId: string | null;
}

// A connector's credential, sealed (`CredentialsService.sealFor`) — the secret encrypted — and tried
// before it is stored (D223): what is stored is the ciphertext the test read.
export interface ConnectorCredentialSave {
  connectorId: string;
  data: CredentialData;
  // The connector's owner: its credential is theirs (D30).
  owner: OwnerRef;
}

export interface HarnessCredentialSave {
  harnessId: string;
  input: CredentialInputBody;
  owner: OwnerRef;
}

// When a credential expires, and the moment it is looked at.
export interface ExpiryInput {
  expiresAt: Date | null;
  now: Date;
}
