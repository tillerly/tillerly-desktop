import { describe, expect, test } from 'vitest';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { SiteUrlUtils } from '../../src/common/utils/site-url.utils';
import { RejectedError } from '../../src/common/domain-error';
import type { ConnectorRepository } from '../../src/connectors/connector.repository';
import type { ConnectorForUse } from '../../src/connectors/connectors.interface';
import { TrackerSitesUtils } from '../../src/connectors/trackers/utils/tracker-sites.utils';
import { AuthHeadersUtils } from '../../src/connectors/utils/auth-headers.utils';
import { StoredVendorConnections } from '../../src/connectors/vendors/stored-vendor-connections.adapter';
import type { VendorConnectionFailures } from '../../src/connectors/vendors/vendors.interface';
import type { CredentialsService } from '../../src/credentials/credentials.service';
import type { StoredCredential } from '../../src/credentials/credentials.interface';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { OWNER } from '../tenancy/owner-fixtures';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';

// The connection the domain gives a provider (D130), over stored connectors: its name, its URL and
// the headers of its scheme, never the secret; no connector, no credential or an expired one
// refused in the provider's words; on a tracker's site, the one a human added; and what a member
// has, the secret unread.

// A refusal of a client, naming the case the domain decided: what the test reads back.
class Refused extends RejectedError {
  readonly code = 'TEST_REFUSED';
}

const failures: VendorConnectionFailures = {
  notFound: () => new Refused('not found'),
  noCredential: (name) => new Refused(`${name}: no credential`),
  expired: ({ name, on }) => new Refused(`${name}: expired on ${on}`),
};

const credential = (expiresAt: Date | null): StoredCredential => ({
  id: 'credential-1',
  label: 'A token',
  username: 'dev@acme.test',
  hint: '••••oken',
  expiresAt,
  status: 'ok',
  statusMessage: null,
  validatedAt: null,
  updatedAt: new Date(),
  encryptedSecret: 'v1:encrypted',
});

const connector = (change: Partial<ConnectorForUse> = {}): ConnectorForUse => ({
  ...OWNER,
  id: 'connector-1',
  key: 'tracker',
  name: 'A tracker',
  kind: 'api',
  authMode: 'credential',
  authScheme: 'bearer',
  url: 'https://tracker.acme.test/',
  harnessServerName: null,
  tracker: 'jira',
  builtIn: true,
  credential: credential(null),
  ...change,
});

// The domain's connections over the connectors given; the secret decrypts to one token.
const connectionsOver = (connectors: ConnectorForUse[]) =>
  new StoredVendorConnections(
    {
      findForUse: (_owner: OwnerRef, key: string) =>
        Promise.resolve(connectors.find((each) => each.key === key) ?? null),
      findTrackersForUse: () => Promise.resolve(connectors),
    } as unknown as ConnectorRepository,
    { secretOf: () => ({ token: 'not-a-real-token' }) } as unknown as CredentialsService,
    new CredentialExpiryUtils(new DateFormatUtils()),
    new AuthHeadersUtils(),
    new TrackerSitesUtils(new SiteUrlUtils()),
  );

describe('VendorConnections: the connection the domain gives a provider (D130)', () => {
  test('Given a connector with a valid credential, when a provider asks for it, then it is given its name, its URL and the headers of its scheme — never the secret', async () => {
    const connection = await connectionsOver([connector()]).forUse(OWNER, 'tracker', failures);

    expect(connection).toEqual({
      name: 'A tracker',
      url: 'https://tracker.acme.test/',
      headers: { Authorization: 'Bearer not-a-real-token' },
    });
  });

  test.each([
    ['no such connector', [], 'not found'],
    [
      'a connector with no credential',
      [connector({ credential: null })],
      'A tracker: no credential',
    ],
    [
      'a credential past its expiry',
      [connector({ credential: credential(new Date('2026-01-02T23:59:59.999Z')) })],
      'A tracker: expired on 2026-01-02',
    ],
  ])(
    'Given %s, when a provider asks for it, then the provider’s own refusal is thrown',
    async (_case, connectors, message) => {
      await expect(connectionsOver(connectors).forUse(OWNER, 'tracker', failures)).rejects.toThrow(
        new Refused(message),
      );
    },
  );

  test('Given two connectors of a tracker on one site, when a provider asks for the site, then the one a human added is given, the site compared without its slashes and its case', async () => {
    const added = connector({
      id: 'connector-2',
      key: 'tracker-acme',
      name: 'Added',
      builtIn: false,
    });

    const connection = await connectionsOver([connector(), added]).forSite(
      OWNER,
      { tracker: 'jira', siteUrl: 'HTTPS://tracker.acme.test' },
      failures,
    );

    expect(connection.name).toBe('Added');
  });

  test('Given a connector with a credential and one without, when a provider asks what they have, then it learns it without the secret being read', async () => {
    const connections = connectionsOver([
      connector(),
      connector({ key: 'bare', url: null, credential: null }),
    ]);

    expect(await connections.presenceOf(OWNER, 'tracker')).toEqual({
      hasCredential: true,
      url: 'https://tracker.acme.test/',
    });
    expect(await connections.presenceOf(OWNER, 'bare')).toEqual({
      hasCredential: false,
      url: null,
    });
    expect(await connections.presenceOf(OWNER, 'none')).toBeNull();
  });
});
