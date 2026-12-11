import type {
  ConnectorChange,
  ConnectorDefaults,
  ConnectorForUse,
  ConnectorRecord,
  NewConnector,
  ConnectorStatus,
} from './connectors.interface';
import type { TrackerKind } from './trackers/trackers.types';
import type { OwnerRef } from '../tenancy/tenancy.interface';

// The connectors of the members (D30): every read and write is of one member — whose credential
// reads (D31); a connector of another member, read by its id, is not found (D40).
export abstract class ConnectorRepository {
  // The built-in first, then by name.
  abstract list(owner: OwnerRef): Promise<ConnectorRecord[]>;

  abstract findById(owner: OwnerRef, id: string): Promise<ConnectorRecord | null>;

  abstract findMcp(owner: OwnerRef): Promise<ConnectorRecord[]>;

  abstract findForUse(owner: OwnerRef, key: string): Promise<ConnectorForUse | null>;

  abstract findForUseById(owner: OwnerRef, id: string): Promise<ConnectorForUse | null>;

  abstract findManyForUse(owner: OwnerRef, keys: readonly string[]): Promise<ConnectorForUse[]>;

  // The id of the new connector; null when the member already has one with its key.
  abstract create(connector: NewConnector, owner: OwnerRef): Promise<string | null>;

  // A change makes the last check stale: the status starts again from unknown.
  abstract update(owner: OwnerRef, id: string, change: ConnectorChange): Promise<void>;

  // false when a project still uses it: the foreign key refused the delete.
  abstract delete(owner: OwnerRef, id: string): Promise<boolean>;

  abstract findByIds(owner: OwnerRef, ids: readonly string[]): Promise<ConnectorRecord[]>;

  // Forgets the last check: what was checked is no longer what is stored.
  abstract resetStatus(owner: OwnerRef, id: string): Promise<void>;

  abstract recordStatus(
    owner: OwnerRef,
    id: string,
    outcome: ConnectorStatus,
    at: Date,
  ): Promise<void>;

  // A built-in connector is created once; its kind follows the code, the rest stays the human's.
  abstract ensureDefault(defaults: ConnectorDefaults, owner: OwnerRef): Promise<void>;

  // Deletes the member's built-in connectors whose key the catalogue no longer has, with their
  // credentials and policy rules (D167); one a project still uses is kept, its keys answered.
  abstract removeRetiredDefaults(owner: OwnerRef, keys: readonly string[]): Promise<string[]>;

  // The connectors of a tracker's sites: the built-in one, and the ones a human added.
  abstract findTrackersForUse(owner: OwnerRef, tracker: TrackerKind): Promise<ConnectorForUse[]>;

  // A repository to check the member's credential of a code host on: one of their enabled projects
  // on that code host (D48), never another member's.
  abstract enabledCodeHostRepo(owner: OwnerRef, codeHost: string): Promise<string | null>;
}
