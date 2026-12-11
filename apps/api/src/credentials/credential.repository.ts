import type {
  CredentialChange,
  CredentialData,
  CredentialValidation,
  OwnedCredential,
  StoredCredential,
} from './credentials.interface';
import type { OwnerRef } from '../tenancy/tenancy.interface';

// The credentials of the connectors and of the harnesses, one per owner.
export abstract class CredentialRepository {
  // A new credential replaces the old one, and is unchecked until its next check.
  abstract saveForConnector(
    connectorId: string,
    data: CredentialData,
    owner: OwnerRef,
  ): Promise<void>;

  abstract saveForHarness(harnessId: string, data: CredentialData, owner: OwnerRef): Promise<void>;

  // The number of credentials changed: 0 when the member has none with this id (D40).
  abstract update(owner: OwnerRef, id: string, change: CredentialChange): Promise<number>;

  abstract delete(owner: OwnerRef, id: string): Promise<number>;

  // Removes the credential of an owner, when it has one.
  abstract deleteForConnector(connectorId: string): Promise<void>;

  abstract deleteForHarness(harnessId: string, owner: OwnerRef): Promise<void>;

  // Every credential of the member, of their connectors and their harnesses (a deactivation).
  // Joins the transaction open in the call.
  abstract deleteAllOf(owner: OwnerRef): Promise<void>;

  abstract recordValidation(validation: CredentialValidation, at: Date): Promise<void>;

  abstract findStoredForHarness(
    harnessId: string,
    owner: OwnerRef,
  ): Promise<StoredCredential | null>;

  // Every credential of a member, with the connector or the harness it belongs to.
  abstract withOwners(owner: OwnerRef): Promise<OwnedCredential[]>;
}
