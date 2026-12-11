import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type {
  VendorConnection,
  VendorConnectionFailures,
  VendorConnectorPresence,
  VendorSiteQuery,
} from './vendors.interface';

// The connection of a member's connector, as the domain gives it to a provider (D130): the
// provider never reads a connector, a credential or a secret itself. The domain decides when a
// connection cannot be used — no connector, no credential, an expired one — in one place; the
// provider says it in its vendor's words, through the failures it passes.
export abstract class VendorConnections {
  // The member's connector of this key, whose credential reads (D31).
  abstract forUse(
    owner: OwnerRef,
    connectorKey: string,
    failures: VendorConnectionFailures,
  ): Promise<VendorConnection>;

  // What the member's connector of this key has, its secret neither read nor checked; null when the
  // member has no such connector.
  abstract presenceOf(
    owner: OwnerRef,
    connectorKey: string,
  ): Promise<VendorConnectorPresence | null>;

  // The member's connector of a tracker whose URL is the site: the one a human added first,
  // when the built-in connector has the same URL.
  abstract forSite(
    owner: OwnerRef,
    site: VendorSiteQuery,
    failures: VendorConnectionFailures,
  ): Promise<VendorConnection>;
}
