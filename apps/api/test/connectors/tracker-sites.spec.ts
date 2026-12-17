import { describe, expect, test } from 'vitest';
import type { ConnectorForUse } from '../../src/connectors/connectors.interface';
import { TrackerSitesUtils } from '../../src/connectors/trackers/utils/tracker-sites.utils';
import { SiteUrlUtils } from '../../src/common/utils/site-url.utils';
import { OWNER } from '../tenancy/owner-fixtures';

// TrackerSitesUtils over the real SiteUrlUtils: a project of a site read with the connector added
// for it, whatever the case and the trailing slash; the built-in connector's site with it; the site
// added first when both have one URL; a site no connector has, or no site, none — never the
// built-in one; a connector's site its URL without its trailing slashes, none without one.

const sites = new TrackerSitesUtils(new SiteUrlUtils());

const connector = (key: string, url: string | null, builtIn = false): ConnectorForUse => ({
  ...OWNER,
  id: key,
  key,
  name: key,
  kind: 'api',
  authMode: 'credential',
  authScheme: 'basic',
  url,
  harnessServerName: null,
  tracker: 'jira',
  builtIn,
  credential: null,
});

// A URL typed on a card has no bound: slashes enough that a run of them read again from each of its
// slashes takes seconds, and far over what reading it once takes.
const MANY_SLASHES = '/'.repeat(100_000);
const READ_AT_ONCE_MS = 500;

const BUILT_IN = connector('jira', 'https://acme.atlassian.net', true);
const OTHER = connector('jira-other', 'https://other.atlassian.net/');

describe('TrackerSitesUtils.connectorFor: every Jira connector is a site', () => {
  test('Given a connector added for a site, when a project of that site is read, then it is read with that connector, whatever the case and the trailing slash', () => {
    expect(sites.connectorFor('https://Other.atlassian.net', [BUILT_IN, OTHER])).toBe(OTHER);
  });

  test('Given a site whose URL holds a hundred thousand slashes before its last letter, when it is compared, then it is read at once', () => {
    const startedAt = performance.now();

    expect(
      sites.connectorFor(`https://acme.atlassian.net${MANY_SLASHES}x`, [BUILT_IN, OTHER]),
    ).toBeNull();
    expect(performance.now() - startedAt).toBeLessThan(READ_AT_ONCE_MS);
  });

  test('Given the built-in connector’s site, when a project of it is read, then the built-in connector reads it', () => {
    expect(sites.connectorFor('https://acme.atlassian.net/', [BUILT_IN, OTHER])).toBe(BUILT_IN);
  });

  test('Given the built-in connector and a site added with the same URL, when a project of it is read, then the site added reads it', () => {
    const same = connector('jira-acme', 'https://ACME.atlassian.net/');

    expect(sites.connectorFor('https://acme.atlassian.net', [BUILT_IN, same])).toBe(same);
  });

  test('Given a site no connector has, or no site, when a project is read, then no connector reads it: the built-in token never goes to another site', () => {
    expect(sites.connectorFor('https://third.atlassian.net', [BUILT_IN, OTHER])).toBeNull();
    expect(sites.connectorFor(null, [connector('jira', null, true), OTHER])).toBeNull();
    expect(sites.connectorFor('https://acme.atlassian.net', [])).toBeNull();
  });
});

describe('TrackerSitesUtils.siteOf', () => {
  test('Given a connector of a tracker, built in or added, when its site is asked, then it is its own URL without its trailing slashes; none without a URL', () => {
    expect(
      sites.siteOf({ tracker: 'jira', builtIn: true, url: ' https://acme.atlassian.net// ' }),
    ).toBe('https://acme.atlassian.net');
    expect(
      sites.siteOf({ tracker: 'jira', builtIn: false, url: 'https://other.atlassian.net/' }),
    ).toBe('https://other.atlassian.net');
    expect(sites.siteOf({ tracker: 'jira', builtIn: true, url: null })).toBeNull();
    expect(sites.siteOf({ tracker: 'jira', builtIn: true, url: '  ' })).toBeNull();
  });
});
