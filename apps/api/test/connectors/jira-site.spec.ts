import { TriedCredentials } from '../../src/connectors/vendors/tried-credentials.service';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import type { ConnectorRepository } from '../../src/connectors/connector.repository';
import type { ConnectorForUse } from '../../src/connectors/connectors.interface';
import type { CredentialsService } from '../../src/credentials/credentials.service';
import { JiraClient } from '../../src/providers/atlassian/tracker/jira.client';
import { JiraMapper } from '../../src/providers/atlassian/tracker/jira.mapper';
import { AdfUtils } from '../../src/providers/atlassian/tracker/utils/adf.utils';
import { JiraFieldsUtils } from '../../src/providers/atlassian/tracker/utils/jira-fields.utils';
import { JiraJqlUtils } from '../../src/providers/atlassian/tracker/utils/jira-jql.utils';
import { JiraSprintsUtils } from '../../src/providers/atlassian/tracker/utils/jira-sprints.utils';
import { AuthHeadersUtils } from '../../src/connectors/utils/auth-headers.utils';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { TrackerSitesUtils } from '../../src/connectors/trackers/utils/tracker-sites.utils';
import { StoredVendorConnections } from '../../src/connectors/vendors/stored-vendor-connections.adapter';
import { SiteUrlUtils } from '../../src/common/utils/site-url.utils';
import { OWNER } from '../tenancy/owner-fixtures';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { VendorFailureSentencesUtils } from '../../src/connectors/vendors/utils/vendor-failure-sentences.utils';
import { JiraFailureStrategy } from '../../src/providers/atlassian/tracker/jira-failure.strategy';
import { TtlCacheUtils } from '../../src/common/utils/ttl-cache.utils';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// JiraClient over the real StoredVendorConnections on a stand-in repository, `fetch` stubbed: a
// project of the built-in connector's site read at that URL with its credential; a connector with
// no site URL, or a site no connector has, refused before any request; a key is its branch's
// segment.
//
// Seen failing with the built-in fallback put back, as were tracker-sites.spec.ts,
// ticket-trackers.spec.ts and the Builder's list with the workspace's site.

const credential = {
  id: 'credential-1',
  label: 'Jira token',
  username: 'dev@acme.com',
  hint: '••••oken',
  expiresAt: null,
  status: 'ok' as const,
  statusMessage: null,
  validatedAt: null,
  updatedAt: new Date(),
  encryptedSecret: 'v1:encrypted',
};

const jiraConnector = (change: Partial<ConnectorForUse> = {}): ConnectorForUse => ({
  ...OWNER,
  id: 'connector-jira',
  key: 'jira',
  name: 'Jira',
  kind: 'api',
  authMode: 'credential',
  authScheme: 'basic',
  url: 'https://acme.atlassian.net/',
  harnessServerName: null,
  tracker: 'jira',
  builtIn: true,
  credential,
  ...change,
});

// The Jira client over the connectors given, through the domain's own connections; nothing else of the
// service is read.
const clientOver = (connectors: ConnectorForUse[]) => {
  const sprints = new JiraSprintsUtils();
  const urls = new SiteUrlUtils();
  const connections = new StoredVendorConnections(
    {
      findForUse: (_owner: OwnerRef, key: string) =>
        Promise.resolve(connectors.find((connector) => connector.key === key) ?? null),
      findTrackersForUse: () => Promise.resolve(connectors),
    } as unknown as ConnectorRepository,
    { secretOf: () => ({ token: 'jira-token' }) } as unknown as CredentialsService,
    new CredentialExpiryUtils(new DateFormatUtils()),
    new AuthHeadersUtils(),
    new TrackerSitesUtils(urls),
    new TriedCredentials(),
  );
  return new JiraClient(
    connections,
    new JiraMapper(sprints, new AdfUtils()),
    sprints,
    new JiraFieldsUtils(),
    new JiraJqlUtils(),
    urls,
    new VendorHttpUtils(new ErrorUtils(), new OptionalUtils()),
    new TtlCacheUtils(),
    new OptionalUtils(),
    new VendorFailureSentencesUtils(),
    new JiraFailureStrategy(),
  );
};

// Jira answering "myself", and the URLs the client asked.
const jiraAnswering = () => {
  const asked: string[] = [];
  vi.stubGlobal('fetch', (url: string) => {
    asked.push(url);
    return Promise.resolve(
      new Response(JSON.stringify({ accountId: 'me', displayName: 'Dev' }), { status: 200 }),
    );
  });
  return asked;
};

afterEach(() => vi.unstubAllGlobals());

describe('JiraClient: every Jira connector is a site, its URL', () => {
  test('Given the built-in connector and its site URL, when a project of that site is read, then it is read there, with its credential', async () => {
    const asked = jiraAnswering();

    await clientOver([jiraConnector()]).myself(OWNER, { siteUrl: 'https://acme.atlassian.net' });

    expect(asked).toEqual(['https://acme.atlassian.net/rest/api/3/myself']);
  });

  test('Given a connector with no site URL, when it is tested, then it is refused before any request, naming it and where to set its site', async () => {
    const asked = jiraAnswering();

    await expect(
      clientOver([jiraConnector({ url: null })]).checkAccess(OWNER, 'jira'),
    ).rejects.toThrow('Jira has no site URL: set its Site URL on the Connectors page');
    expect(asked).toEqual([]);
  });

  test('Given a site no connector has, when it is read, then it is refused: the built-in token never goes to another site', async () => {
    const asked = jiraAnswering();

    await expect(
      clientOver([jiraConnector()]).myself(OWNER, { siteUrl: 'https://third.atlassian.net' }),
    ).rejects.toThrow('No Jira connector has https://third.atlassian.net as its site');
    expect(asked).toEqual([]);
  });
});

describe('JiraClient.branchSegmentOf: the segment of a ticket’s branch', () => {
  test('Given a Jira key, when the segment of its branch is asked, then it is the key as it is', () => {
    expect(clientOver([jiraConnector()]).branchSegmentOf('PAY-123')).toBe('PAY-123');
  });
});
