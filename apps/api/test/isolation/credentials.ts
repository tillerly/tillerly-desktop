import { randomUUID } from 'node:crypto';
import { ofEachParty, type Party, type World } from './door-proofs';

// Each party's credential of a vendor (D31), set on their own connector as the Connectors page sets
// it, distinct from everyone's: what a tool or a loop must read that vendor with, for that party's
// work only. Set once per file and vendor.

const unique = (prefix: string): string => `${prefix}-${randomUUID().slice(0, 8)}`;

// Each party's credential of a vendor (D31) for the isolation audit, set on their own connector as
// the Connectors page sets it, distinct from everyone's, and how it shows in a vendor's call: what a
// tool or a loop must read that vendor with, for that party's work only.
//
// The vendors a member's credential reads: the code host, the tracker, the CI.
export type VendorKey = 'bitbucket' | 'jira' | 'buildkite';

interface VendorAccess {
  // The connector's API URL, by the party's organization: a Jira site, a Buildkite organization; none
  // where the vendor has one of its own (Bitbucket Cloud).
  url: (organization: string) => string | undefined;
  // How the credential shows in a call's headers (AuthHeadersUtils): Basic for Atlassian's, the token
  // itself for a bearer.
  shownAs: (username: string, token: string) => string;
}

const basic = (username: string, token: string): string =>
  Buffer.from(`${username}:${token}`).toString('base64');

const VENDORS: Record<VendorKey, VendorAccess> = {
  bitbucket: { url: () => undefined, shownAs: basic },
  jira: { url: (organization) => `https://${organization}.atlassian.net`, shownAs: basic },
  buildkite: {
    url: (organization) => `https://api.buildkite.com/v2/organizations/${organization}`,
    shownAs: (_username, token) => token,
  },
};

// The organization's name in its vendors' URLs: A is acme, B globex.
const ORGANIZATIONS: Record<Party, string> = {
  developer: 'acme',
  teammate: 'acme',
  stranger: 'globex',
};

// The URL of the party's organization at a vendor: a Jira site, a Buildkite organization.
export const vendorUrlOf = (key: VendorKey, party: Party): string =>
  VENDORS[key].url(ORGANIZATIONS[party]) ?? '';

const credentialOf = async (world: World, key: VendorKey, party: Party): Promise<string> => {
  const person = world.tenants[party];
  const { id } = await world.app.db.prisma.connector.update({
    where: { memberId_key: { memberId: person.memberId, key } },
    data: { url: VENDORS[key].url(ORGANIZATIONS[party]) },
    select: { id: true },
  });
  const token = unique(`${key}-token-of-${party}`);
  await person.caller.ok(
    'PUT /api/tenants/:tenantId/connectors/:id/credential',
    `/api/tenants/:tenantId/connectors/${id}/credential`,
    {
      label: unique(key),
      username: person.email,
      token,
    },
  );
  return VENDORS[key].shownAs(person.email, token);
};

const credentials = new WeakMap<World, Map<VendorKey, Promise<Record<Party, string>>>>();

// Each party's credential of the vendor, as its calls carry it.
export const vendorCredentialsOf = (
  world: World,
  key: VendorKey,
): Promise<Record<Party, string>> => {
  const ofWorld = credentials.get(world) ?? new Map<VendorKey, Promise<Record<Party, string>>>();
  const set = ofWorld.get(key) ?? ofEachParty((party) => credentialOf(world, key, party));
  ofWorld.set(key, set);
  credentials.set(world, ofWorld);
  return set;
};
