import { describe, expect, test } from 'vitest';
import { NO_GUIDANCE } from '@tillerly/contracts/connectors/connectors.constants';
import { needsSite, urlFieldOf } from './connector-card';

// Proves what a connector's detail offers for its URL: the field by kind, key and tracker —
// every site's Site URL, the Jira connector's included, none for the code host, the CI's with
// its example — and `needsSite`.
describe('urlFieldOf', () => {
  test('Given an MCP server, when its URL field is asked, then it is the MCP server URL, with no placeholder', () => {
    expect(urlFieldOf({ kind: 'mcp', tracker: null, guidance: NO_GUIDANCE })).toEqual({
      label: 'card.url.mcp',
    });
  });

  test('Given the Jira connector, when its URL field is asked, then it is the URL of its site, like any site', () => {
    expect(
      urlFieldOf({
        kind: 'api',
        tracker: 'jira',
        guidance: {
          credentialHelp: 'jira',
          harnessHelp: null,
          apiUrlExample: null,
          ticketsKey: null,
        },
      }),
    ).toEqual({ label: 'card.url.site', placeholder: 'card.url.sitePlaceholder' });
  });

  test('Given the code host connector, whose plug-in names no example of its URL, when its URL field is asked, then there is none: its URL is not edited here', () => {
    expect(
      urlFieldOf({
        kind: 'api',
        tracker: null,
        guidance: {
          credentialHelp: 'bitbucket',
          harnessHelp: null,
          apiUrlExample: null,
          ticketsKey: null,
        },
      }),
    ).toBeNull();
  });

  test('Given the CI connector, whose plug-in names an example of its URL, when its URL field is asked, then it is an API URL with that example', () => {
    expect(
      urlFieldOf({
        kind: 'api',
        tracker: null,
        guidance: {
          credentialHelp: 'buildkite',
          harnessHelp: null,
          apiUrlExample: 'buildkite',
          ticketsKey: null,
        },
      }),
    ).toEqual({ label: 'card.url.api', placeholder: 'help.apiUrl.buildkite' });
  });

  test('Given a Jira site a human added, when its URL field is asked, then it is the URL of the site', () => {
    expect(urlFieldOf({ kind: 'api', tracker: 'jira', guidance: NO_GUIDANCE })).toEqual({
      label: 'card.url.site',
      placeholder: 'card.url.sitePlaceholder',
    });
  });
});

describe('needsSite', () => {
  test('Given a site of a tracker without a URL, when it is asked, then it needs one; with one, or no tracker, it does not', () => {
    expect(needsSite({ tracker: 'jira', url: null })).toBe(true);
    expect(needsSite({ tracker: 'jira', url: 'https://acme.atlassian.net' })).toBe(false);
    expect(needsSite({ tracker: null, url: null })).toBe(false);
  });
});
