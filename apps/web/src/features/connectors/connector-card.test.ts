import { describe, expect, test } from 'vitest';
import { NO_GUIDANCE } from '@tillerly/contracts/connectors/connectors.constants';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import { needsSite, urlEdited, urlFieldOf } from './connector-card';

// Proves what a connector's detail offers for its URL: the field by kind, key, tracker and group —
// every site's Site URL, the Jira connector's included; none for a code host whose plug-in names no
// words; a code host's hosted service read-only (GitHub's, GitLab's); the CI's API URL with its
// example — whether its form sends it (`urlEdited`), and `needsSite`.

// The guidance of a built-in connector: the key of its credential's help, of its API URL's words, of
// its tickets' project.
const guidanceOf = (
  credentialHelp: string,
  apiUrlExample: string | null,
  ticketsKey: string | null,
): ConnectorView['guidance'] => ({ credentialHelp, harnessHelp: null, apiUrlExample, ticketsKey });

const GITHUB = {
  kind: 'api',
  tracker: 'github',
  guidance: guidanceOf('github', 'github', 'repository'),
  group: 'code_host',
} as const;

const BUILDKITE = {
  kind: 'api',
  tracker: null,
  guidance: guidanceOf('buildkite', 'buildkite', null),
  group: 'ci',
} as const;

describe('urlFieldOf', () => {
  test('Given an MCP server, when its URL field is asked, then it is the MCP server URL, edited, with no example', () => {
    expect(
      urlFieldOf({ kind: 'mcp', tracker: null, guidance: NO_GUIDANCE, group: 'other' }),
    ).toEqual({ kind: 'edited', label: 'card.url.mcp' });
  });

  test('Given the Jira connector, when its URL field is asked, then it is the URL of its site, like any site', () => {
    expect(
      urlFieldOf({
        kind: 'api',
        tracker: 'jira',
        guidance: guidanceOf('jira', null, null),
        group: 'tickets',
      }),
    ).toEqual({ kind: 'edited', label: 'card.url.site', words: 'card.url.sitePlaceholder' });
  });

  test('Given a code host whose plug-in names no words of its URL, when its URL field is asked, then there is none: its URL is not shown here', () => {
    expect(
      urlFieldOf({
        kind: 'api',
        tracker: null,
        guidance: guidanceOf('bitbucket', null, null),
        group: 'code_host',
      }),
    ).toBeNull();
  });

  test('Given the CI connector, whose plug-in names an example of its URL, when its URL field is asked, then it is an API URL, edited, with that example', () => {
    expect(urlFieldOf(BUILDKITE)).toEqual({
      kind: 'edited',
      label: 'card.url.api',
      words: 'help.apiUrl.buildkite',
    });
  });

  test('Given a code host that tracks its own issues, whose plug-in names the service it is, when its URL field is asked, then it is that hosted service, read-only — never a site of Atlassian’s', () => {
    expect(urlFieldOf(GITHUB)).toEqual({
      kind: 'hosted',
      label: 'card.url.hosted',
      words: 'help.apiUrl.github',
    });
  });

  test('Given a Jira site a human added, when its URL field is asked, then it is the URL of the site', () => {
    expect(
      urlFieldOf({ kind: 'api', tracker: 'jira', guidance: NO_GUIDANCE, group: 'tickets' }),
    ).toEqual({ kind: 'edited', label: 'card.url.site', words: 'card.url.sitePlaceholder' });
  });
});

describe('urlEdited', () => {
  test('Given a hosted code host and the CI connector, when the form asks whether it sends their URL, then never the code host’s, the CI’s yes', () => {
    expect([urlEdited(GITHUB), urlEdited(BUILDKITE)]).toEqual([false, true]);
  });
});

describe('needsSite', () => {
  test('Given a site of a tracker without a URL, when it is asked, then it needs one; with one, or no tracker, it does not', () => {
    expect(needsSite({ tracker: 'jira', url: null })).toBe(true);
    expect(needsSite({ tracker: 'jira', url: 'https://acme.atlassian.net' })).toBe(false);
    expect(needsSite({ tracker: null, url: null })).toBe(false);
  });
});
