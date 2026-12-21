import { Injectable } from '@nestjs/common';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import { assertFound, assertNoRefusal } from '../../common/assert';
import type { DomainError } from '../../common/domain-error';
import type { StoredCredential } from '../../credentials/credentials.interface';
import { CredentialsService } from '../../credentials/credentials.service';
import { CredentialExpiryUtils } from '../../credentials/utils/credential-expiry.utils';
import type { ConnectorForUse } from '../connectors.interface';
import { ConnectorRepository } from '../connector.repository';
import { TrackerSitesUtils } from '../trackers/utils/tracker-sites.utils';
import { AuthHeadersUtils } from '../utils/auth-headers.utils';
import { TriedCredentials } from './tried-credentials.service';
import { VendorConnections } from './vendor-connections.port';
import type {
  VendorConnection,
  VendorConnectionFailures,
  VendorConnectorPresence,
  VendorSiteQuery,
} from './vendors.interface';

// The connections of the stored connectors: the connector of the member, its credential checked —
// there, and not expired —, decrypted and made into the headers of its scheme. Within the test of a
// credential not stored yet, that credential for its connector (TriedCredentials, D223).
@Injectable()
export class StoredVendorConnections extends VendorConnections {
  constructor(
    private readonly connectors: ConnectorRepository,
    private readonly credentials: CredentialsService,
    private readonly expiry: CredentialExpiryUtils,
    private readonly headers: AuthHeadersUtils,
    private readonly sites: TrackerSitesUtils,
    private readonly tried: TriedCredentials,
  ) {
    super();
  }

  async forUse(
    owner: OwnerRef,
    connectorKey: string,
    failures: VendorConnectionFailures,
  ): Promise<VendorConnection> {
    const connector = await this.connectors.findForUse(owner, connectorKey);
    return this.connectionOf(assertFound(connector, failures.notFound), failures);
  }

  async presenceOf(owner: OwnerRef, connectorKey: string): Promise<VendorConnectorPresence | null> {
    const connector = await this.connectors.findForUse(owner, connectorKey);
    return (
      connector && {
        hasCredential: this.tried.credentialOf(connector) !== null,
        url: connector.url,
      }
    );
  }

  async forSite(
    owner: OwnerRef,
    { tracker, siteUrl }: VendorSiteQuery,
    failures: VendorConnectionFailures,
  ): Promise<VendorConnection> {
    const connector = this.sites.connectorFor(
      siteUrl,
      await this.connectors.findTrackersForUse(owner, tracker),
    );
    return this.connectionOf(assertFound(connector, failures.notFound), failures);
  }

  private connectionOf(
    connector: ConnectorForUse,
    failures: VendorConnectionFailures,
  ): VendorConnection {
    const credential = assertFound(this.tried.credentialOf(connector), () =>
      failures.noCredential(connector.name),
    );
    assertNoRefusal(this.expiredRefusalOf(connector, credential, failures));
    return {
      name: connector.name,
      url: connector.url,
      headers: this.headers.build({
        scheme: connector.authScheme,
        username: credential.username,
        secret: this.credentials.secretOf(credential),
      }),
    };
  }

  // The client's refusal of a credential past its expiry; none while it is valid or has none.
  private expiredRefusalOf(
    connector: ConnectorForUse,
    credential: StoredCredential,
    failures: VendorConnectionFailures,
  ): DomainError | null {
    const on = this.expiry.expiredOn({ expiresAt: credential.expiresAt, now: new Date() });
    return on === null ? null : failures.expired({ name: connector.name, on });
  }
}
