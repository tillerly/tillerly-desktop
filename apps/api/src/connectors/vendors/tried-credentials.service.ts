import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import type { StoredCredential } from '../../credentials/credentials.interface';
import type { ConnectorForUse, TriedCredential } from '../connectors.interface';

// A credential tried before it is stored (D223), given to the vendors' clients for the time of its test
// alone: the clients read their connection through VendorConnections, by the connector's key, never
// the credential the test carries; within `during`, and for that connector only, the connection is
// built from the credential tried. Another call — an agent's, another test — runs outside it and reads
// the stored one, as a transaction is held in this call alone (PrismaTransactions).
@Injectable()
export class TriedCredentials {
  private readonly tried = new AsyncLocalStorage<TriedCredential>();

  // `work` run with the connector's credential — the one it carries — in place of its stored one.
  during<T>(connector: ConnectorForUse, work: () => Promise<T>): Promise<T> {
    return this.tried.run({ connectorId: connector.id, credential: connector.credential }, work);
  }

  // The credential a connection of this connector is built from: the one tried, within a test of it;
  // else the one stored.
  credentialOf(connector: ConnectorForUse): StoredCredential | null {
    const tried = this.tried.getStore();
    return tried?.connectorId === connector.id ? tried.credential : connector.credential;
  }
}
