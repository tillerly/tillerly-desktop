import { describe, expect, test } from 'vitest';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { RejectedError } from '../../src/common/domain-error';
import { SiteUrlUtils } from '../../src/common/utils/site-url.utils';
import type { ConnectorRepository } from '../../src/connectors/connector.repository';
import type { ConnectorForUse } from '../../src/connectors/connectors.interface';
import { TrackerSitesUtils } from '../../src/connectors/trackers/utils/tracker-sites.utils';
import { AuthHeadersUtils } from '../../src/connectors/utils/auth-headers.utils';
import { StoredVendorConnections } from '../../src/connectors/vendors/stored-vendor-connections.adapter';
import { TriedCredentials } from '../../src/connectors/vendors/tried-credentials.service';
import type { VendorConnectionFailures } from '../../src/connectors/vendors/vendors.interface';
import type { StoredCredential } from '../../src/credentials/credentials.interface';
import type { CredentialsService } from '../../src/credentials/credentials.service';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { OWNER } from '../tenancy/owner-fixtures';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';

// A credential tried before it is stored (D223) reaches the vendors' clients through the connections
// the domain gives them: within its test, and for its connector only; another connector, a call outside
// the test and a call running beside it read the stored credential.

class Refused extends RejectedError {
  readonly code = 'TEST_REFUSED';
}

const failures: VendorConnectionFailures = {
  notFound: () => new Refused('not found'),
  noCredential: (name) => new Refused(`${name}: no credential`),
  expired: ({ name, on }) => new Refused(`${name}: expired on ${on}`),
};

// A credential whose ciphertext is its token, as the double of `secretOf` below reads it.
const credentialOf = (token: string): StoredCredential => ({
  id: token,
  label: 'A token',
  username: null,
  hint: '••••oken',
  expiresAt: null,
  status: 'ok',
  statusMessage: null,
  validatedAt: null,
  updatedAt: new Date(),
  encryptedSecret: token,
});

const connectorOf = (
  id: string,
  key: string,
  credential: StoredCredential | null,
): ConnectorForUse => ({
  tenantId: OWNER.tenantId,
  memberId: OWNER.memberId,
  id,
  key,
  name: key,
  kind: 'api',
  authMode: 'credential',
  authScheme: 'bearer',
  url: `https://${key}.example`,
  harnessServerName: null,
  tracker: null,
  builtIn: true,
  credential,
});

const GITHUB = connectorOf('connector-github', 'github', credentialOf('stored-github-token'));
const BUILDKITE = connectorOf('connector-buildkite', 'buildkite', credentialOf('stored-bk-token'));
const NEW_GITHUB = connectorOf('connector-github', 'github', credentialOf('tried-github-token'));
const FIRST_GITHUB = connectorOf('connector-github', 'github', credentialOf('first-github-token'));
const NONE_STORED = connectorOf('connector-gitlab', 'gitlab', null);

const tried = new TriedCredentials();
const connections = new StoredVendorConnections(
  {
    findForUse: (_owner: OwnerRef, key: string) =>
      Promise.resolve([GITHUB, BUILDKITE, NONE_STORED].find((each) => each.key === key) ?? null),
  } as unknown as ConnectorRepository,
  {
    secretOf: (credential: StoredCredential) => ({ token: credential.encryptedSecret }),
  } as unknown as CredentialsService,
  new CredentialExpiryUtils(new DateFormatUtils()),
  new AuthHeadersUtils(),
  new TrackerSitesUtils(new SiteUrlUtils()),
  tried,
);

const authorizationOf = async (key: string): Promise<string | undefined> =>
  (await connections.forUse(OWNER, key, failures)).headers.Authorization;

describe('A credential tried before it is stored, given to the vendors’ clients (D223)', () => {
  test('Given a test of a new token, when a client asks for the connector’s connection within it, then it is built from the token tried', async () => {
    const asked = await tried.during(NEW_GITHUB, () => authorizationOf('github'));

    expect(asked).toBe('Bearer tried-github-token');
  });

  test('Given a test of a new token, when a client asks for another connector within it, then that one is its stored credential', async () => {
    const asked = await tried.during(NEW_GITHUB, () => authorizationOf('buildkite'));

    expect(asked).toBe('Bearer stored-bk-token');
  });

  test('Given no test running, when a client asks for the connector, then it is the stored credential', async () => {
    expect(await authorizationOf('github')).toBe('Bearer stored-github-token');
  });

  test('Given a connector with none stored, when its first token is tried, then the client is given it and its presence says a credential', async () => {
    const first = connectorOf('connector-gitlab', 'gitlab', credentialOf('first-gitlab-token'));

    const [asked, presence] = await tried.during(first, () =>
      Promise.all([authorizationOf('gitlab'), connections.presenceOf(OWNER, 'gitlab')]),
    );

    expect(asked).toBe('Bearer first-gitlab-token');
    expect(presence?.hasCredential).toBe(true);
    expect((await connections.presenceOf(OWNER, 'gitlab'))?.hasCredential).toBe(false);
  });

  test('Given two tests of the same connector at once, when each client asks, then each is given its own token and a call beside them the stored one', async () => {
    const pause = () => new Promise((resolve) => setTimeout(resolve, 5));

    const [first, second, beside] = await Promise.all([
      tried.during(FIRST_GITHUB, async () => {
        await pause();
        return authorizationOf('github');
      }),
      tried.during(NEW_GITHUB, () => authorizationOf('github')),
      authorizationOf('github'),
    ]);

    expect([first, second, beside]).toEqual([
      'Bearer first-github-token',
      'Bearer tried-github-token',
      'Bearer stored-github-token',
    ]);
  });
});
