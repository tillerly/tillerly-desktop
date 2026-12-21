import { Injectable } from '@nestjs/common';
import { assertAffected, assertFound, assertNoRefusal } from '../common/assert';
import { CryptoService } from '../common/crypto.service';
import { JsonUtils } from '../common/utils/json.utils';
import { CredentialMapper } from './credential.mapper';
import { CredentialRepository } from './credential.repository';
import { CredentialNotFound, CredentialUnreadable } from './credentials.errors';
import type {
  ConnectorCredentialSave,
  CredentialData,
  CredentialRecord,
  CredentialValidation,
  HarnessCredentialSave,
  OwnedCredential,
  StoredCredential,
} from './credentials.interface';
import type { AuthScheme } from '../connectors/connectors.types';
import type {
  CredentialInputBody,
  CredentialSecret,
  CredentialUpdateBody,
  CredentialSummary,
} from './credentials.types';
import { credentialSecretSchema } from './credentials.validators';
import { CredentialExpiryUtils } from './utils/credential-expiry.utils';
import { CredentialSecretUtils } from './utils/credential-secret.utils';
import type { OwnerRef } from '../tenancy/tenancy.interface';

// The one place a credential is encrypted, decrypted and summarized. The plaintext lives in the
// caller's local variable for the time of one use.
@Injectable()
export class CredentialsService {
  constructor(
    private readonly credentials: CredentialRepository,
    private readonly mapper: CredentialMapper,
    private readonly crypto: CryptoService,
    private readonly secrets: CredentialSecretUtils,
    private readonly json: JsonUtils,
    private readonly expiry: CredentialExpiryUtils,
  ) {}

  summarize(credential: CredentialRecord, now = new Date()): CredentialSummary {
    return this.mapper.toSummary(credential, now);
  }

  secretOf(credential: StoredCredential): CredentialSecret {
    const secret = this.json.parseText({
      text: this.crypto.decrypt(credential.encryptedSecret),
      schema: credentialSecretSchema,
    });
    return assertFound(secret, () => new CredentialUnreadable(credential.label));
  }

  async saveForConnector({ connectorId, data, owner }: ConnectorCredentialSave): Promise<void> {
    await this.credentials.saveForConnector(connectorId, data, owner);
  }

  // What saving a credential of this scheme writes, the secret encrypted: refused when a field its
  // scheme needs is missing or its expiry is past.
  sealFor(scheme: AuthScheme, input: CredentialInputBody): CredentialData {
    return this.dataOf(scheme, input);
  }

  // A sealed credential as a test reads it, never stored (D223).
  candidateOf(data: CredentialData): StoredCredential {
    return this.mapper.toCandidate(data, new Date());
  }

  // The API key of a harness: a bearer token.
  async saveForHarness({ harnessId, input, owner }: HarnessCredentialSave): Promise<void> {
    await this.credentials.saveForHarness(harnessId, this.dataOf('bearer', input), owner);
  }

  async update(owner: OwnerRef, id: string, input: CredentialUpdateBody): Promise<void> {
    assertNoRefusal(this.expiry.pastRefusalOf(input.expiresAt, new Date()));
    assertAffected(
      await this.credentials.update(owner, id, this.mapper.toChange(input)),
      () => new CredentialNotFound(id),
    );
  }

  async delete(owner: OwnerRef, id: string): Promise<void> {
    assertAffected(await this.credentials.delete(owner, id), () => new CredentialNotFound(id));
  }

  async deleteForConnector(connectorId: string): Promise<void> {
    await this.credentials.deleteForConnector(connectorId);
  }

  async deleteForHarness(harnessId: string, owner: OwnerRef): Promise<void> {
    await this.credentials.deleteForHarness(harnessId, owner);
  }

  // A member deactivated keeps no secret: their connectors stay, with no credential.
  async deleteAllOf(owner: OwnerRef): Promise<void> {
    await this.credentials.deleteAllOf(owner);
  }

  async recordValidation(validation: CredentialValidation): Promise<void> {
    await this.credentials.recordValidation(validation, new Date());
  }

  // The member's API key of a harness as it is stored, to be tested: null without one.
  async storedForHarness(harnessId: string, owner: OwnerRef): Promise<StoredCredential | null> {
    return this.credentials.findStoredForHarness(harnessId, owner);
  }

  // The member's API key the harness runs with, decrypted for that run (D30).
  async harnessApiKey(harnessId: string, owner: OwnerRef): Promise<string | null> {
    const stored = await this.credentials.findStoredForHarness(harnessId, owner);
    return stored && (this.secretOf(stored).token ?? null);
  }

  async withOwners(owner: OwnerRef): Promise<OwnedCredential[]> {
    return this.credentials.withOwners(owner);
  }

  private dataOf(scheme: AuthScheme, input: CredentialInputBody): CredentialData {
    assertNoRefusal(this.secrets.refusalOf({ scheme, input }));
    assertNoRefusal(this.expiry.pastRefusalOf(input.expiresAt, new Date()));
    const { secret, hint } = this.secrets.seal({ scheme, input });
    return {
      label: input.label,
      username: this.secrets.usernameOf({ scheme, input }),
      secret: this.crypto.encrypt(JSON.stringify(secret)),
      hint,
      expiresAt: this.mapper.expiresAtOf(input.expiresAt),
    };
  }
}
