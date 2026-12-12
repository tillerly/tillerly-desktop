import { describe, expect, test } from 'vitest';
import { NoTicketTracker, TicketSiteNotSet } from '../../src/connectors/trackers/trackers.errors';
import { TicketTracker } from '../../src/connectors/trackers/ticket-tracker.port';
import {
  JIRA_PROJECT_KEY,
  JIRA_PROJECT_KEY_EXAMPLE,
} from '../../src/providers/atlassian/tracker/jira.constants';
import { GitHubIssuesClient } from '../../src/providers/github/tracker/github-issues.client';
import {
  GITHUB_REPOSITORY,
  GITHUB_REPOSITORY_EXAMPLE,
} from '../../src/providers/github/tracker/github-issues.constants';
import { JiraClient } from '../../src/providers/atlassian/tracker/jira.client';
import { TicketTrackersService } from '../../src/connectors/trackers/ticket-trackers.service';
import { TrackerSitesUtils } from '../../src/connectors/trackers/utils/tracker-sites.utils';
import { SiteUrlUtils } from '../../src/common/utils/site-url.utils';

// The ticket trackers (TicketTrackersService): the page of a ticket, the adapter's own; the adapter
// and the site of a project's Tickets connector; NO_TICKET_TRACKER and TICKET_SITE_NOT_SET refused;
// and the project a project's tickets are read in, a Jira key refused as GitHub's Issues
// repository.

// The page of a ticket is the adapter's own: Jira's, as the API answers it.
const jira = {
  kind: 'jira',
  ticketUrlTemplate: JiraClient.prototype.ticketUrlTemplate,
} as TicketTracker;

const trackersOf = (adapters: TicketTracker[] = [jira]) =>
  new TicketTrackersService(adapters, new TrackerSitesUtils(new SiteUrlUtils()));

const trackers = trackersOf();

const SITE = {
  tracker: 'jira' as const,
  builtIn: false,
  url: 'https://acme.atlassian.net/',
  connectorName: 'Acme Jira',
};
const BUILT_IN = { tracker: 'jira' as const, builtIn: true, url: null, connectorName: 'Jira' };

describe('TicketTrackersService', () => {
  test('Given a project on a Jira site, when the page of its tickets is asked, then the API answers the tracker’s own, with the slot of the key: the dashboard builds no path', () => {
    expect(trackers.ticketUrlTemplateOfConnection(SITE)).toEqual({
      template: 'https://acme.atlassian.net/browse/{key}',
      keyPattern: null,
    });
    expect(trackers.ticketUrlTemplateOf({ tracker: 'jira', siteUrl: 'https://a.net' })).toEqual({
      template: 'https://a.net/browse/{key}',
      keyPattern: null,
    });
  });

  test('Given no site, or a tracker the service has no adapter for, when the page of a ticket is asked, then there is none: the key shows as text', () => {
    expect(trackers.ticketUrlTemplateOfConnection(BUILT_IN)).toBeNull();
    expect(trackers.ticketUrlTemplateOfConnection(null)).toBeNull();
    expect(trackersOf([]).ticketUrlTemplateOfConnection(SITE)).toBeNull();
  });

  test('Given a tracker and its site, when the adapter is asked, then it is the tracker’s, on the site without its trailing slash', () => {
    expect(trackers.at({ tracker: 'jira', siteUrl: ' https://acme.atlassian.net/ ' })).toEqual({
      tracker: jira,
      siteUrl: 'https://acme.atlassian.net',
    });
  });

  test('Given no tracker, no site, or a tracker without an adapter, when the adapter is asked, then there is none', () => {
    expect(trackers.at({ tracker: '', siteUrl: 'https://acme.atlassian.net' })).toBeNull();
    expect(trackers.at({ tracker: 'jira', siteUrl: ' ' })).toBeNull();
    expect(trackersOf([]).at({ tracker: 'jira', siteUrl: 'https://a.net' })).toBeNull();
  });

  test('Given a Jira site a human added, when the site of a project on it is asked, then it is its URL', () => {
    expect(trackers.siteOf({ tickets: SITE, projectName: 'checkout' })).toEqual({
      tracker: jira,
      siteUrl: 'https://acme.atlassian.net',
    });
  });

  test('Given the built-in Jira connector, when the site of a project on it is asked, then it is its own URL, as for every site', () => {
    expect(trackers.siteUrlOf({ ...BUILT_IN, url: 'https://acme.atlassian.net/ ' })).toBe(
      'https://acme.atlassian.net',
    );
    expect(trackers.siteUrlOf(BUILT_IN)).toBeNull();
    expect(trackers.siteUrlOf(null)).toBeNull();
  });

  test('Given a project without Tickets, when its tickets are read, then it is refused NO_TICKET_TRACKER, named', () => {
    expect(() => trackers.siteOf({ tickets: null, projectName: 'acme-worker' })).toThrow(
      NoTicketTracker,
    );
    expect(() => trackers.siteOf({ tickets: null, projectName: 'acme-worker' })).toThrow(
      'acme-worker does not say where its tickets are',
    );
  });

  test('Given a project on a Tickets connector with no site URL, when its tickets are read, then it is refused TICKET_SITE_NOT_SET, naming the connector and the project', () => {
    expect(() => trackers.siteOf({ tickets: BUILT_IN, projectName: 'acme-worker' })).toThrow(
      TicketSiteNotSet,
    );
    expect(() =>
      trackers.siteOf({ tickets: { ...SITE, url: '  ' }, projectName: 'acme-worker' }),
    ).toThrow(
      'Acme Jira has no site URL: set it on Settings › Connectors to read the tickets of acme-worker',
    );
  });

  test('Given a project on a site of a tracker the service has no adapter for, when its tickets are read, then it is refused NO_TICKET_TRACKER', () => {
    expect(() => trackersOf([]).siteOf({ tickets: SITE, projectName: 'acme-worker' })).toThrow(
      NoTicketTracker,
    );
  });
});

// What a project's Tickets are read in (a tracker's project), as each adapter shapes it: Jira's a
// project key and no default, GitHub's a repository's owner/name, the project's own by default.
describe('TicketTrackersService: the project a project’s tickets are read in', () => {
  const keyed = trackersOf([
    {
      kind: 'jira',
      projectKeyPattern: JIRA_PROJECT_KEY,
      projectKeyExample: JIRA_PROJECT_KEY_EXAMPLE,
      defaultProjectKeyOf: TicketTracker.prototype.defaultProjectKeyOf,
    } as TicketTracker,
    {
      kind: 'github',
      projectKeyPattern: GITHUB_REPOSITORY,
      projectKeyExample: GITHUB_REPOSITORY_EXAMPLE,
      defaultProjectKeyOf: GitHubIssuesClient.prototype.defaultProjectKeyOf,
    } as TicketTracker,
  ]);
  const SHOP = { codeHost: 'github', codeHostRepo: 'acme/shop' };

  test('Given Tickets on GitHub that name no Issues repository, when the project is resolved, then it is the project’s own repository; one they name stays theirs', () => {
    expect(keyed.projectKeyOf({ tracker: 'github', projectKey: null, repository: SHOP })).toBe(
      'acme/shop',
    );
    expect(
      keyed.projectKeyOf({ tracker: 'github', projectKey: 'acme/issues', repository: SHOP }),
    ).toBe('acme/issues');
  });

  test('Given Tickets on Jira, or on no tracker, that name no project, when the project is resolved, then there is none: their tickets are not read', () => {
    expect(keyed.projectKeyOf({ tracker: 'jira', projectKey: null, repository: SHOP })).toBeNull();
    expect(keyed.projectKeyOf({ tracker: null, projectKey: null, repository: SHOP })).toBeNull();
  });

  test('Given a Jira key named as GitHub’s Issues repository, when it is checked, then it is refused TRACKER_PROJECT_KEY_REFUSED with an example of GitHub’s shape; a repository, a Jira key on Jira, or no key, is not', () => {
    expect(keyed.acceptsProjectKey({ tracker: 'github', projectKey: 'KL' })).toBe(false);
    expect(keyed.projectKeyRefusalOf({ tracker: 'github', projectKey: 'KL' })).toMatchObject({
      code: 'TRACKER_PROJECT_KEY_REFUSED',
      message: expect.stringContaining('such as acme/shop') as string,
    });
    expect(keyed.projectKeyRefusalOf({ tracker: 'github', projectKey: 'acme/shop' })).toBeNull();
    expect(keyed.projectKeyRefusalOf({ tracker: 'jira', projectKey: 'KL' })).toBeNull();
    expect(keyed.projectKeyRefusalOf({ tracker: 'github', projectKey: null })).toBeNull();
  });
});
