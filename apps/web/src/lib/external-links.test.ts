import { describe, expect, test } from 'vitest';
import { ticketUrl } from './external-links';

// `ticketUrl`, a ticket's key in its tracker's page: whole in a single slot (Jira's), URL-encoded;
// each part a key pattern captures in its own slot (GitHub's), a key it does not match unlinked; a
// part that is a project's path of groups kept a path, each segment encoded (GitLab's); no page or
// no key, no link.

const JIRA_PAGE = { template: 'https://acme.atlassian.net/browse/{key}', keyPattern: null };
// A key of several parts, each in its own slot: an issue of GitHub's.
const ISSUE_PAGE = {
  template: 'https://github.com/{1}/{2}/issues/{3}',
  keyPattern: '^([A-Za-z0-9_.-]+)\\/([A-Za-z0-9_.-]+)#(\\d+)$',
};
// A key whose first part is a project's path with its groups: an issue of GitLab's.
const PATH_PAGE = {
  template: 'https://gitlab.com/{1}/-/issues/{2}',
  keyPattern: '^(.+)#(\\d+)$',
};

describe('ticketUrl', () => {
  test('Given the page of a ticket the API answered, when a key is linked, then the key is written in its slot, URL-encoded', () => {
    expect(ticketUrl({ ticketUrlTemplate: JIRA_PAGE, key: 'PAYX-12' })).toBe(
      'https://acme.atlassian.net/browse/PAYX-12',
    );
    expect(ticketUrl({ ticketUrlTemplate: JIRA_PAGE, key: 'A B' })).toBe(
      'https://acme.atlassian.net/browse/A%20B',
    );
  });

  test('Given a page with a key pattern, when a key is linked, then each part it captures is written in its slot, and a key it does not match has no link', () => {
    expect(ticketUrl({ ticketUrlTemplate: ISSUE_PAGE, key: 'acme/shop#12' })).toBe(
      'https://github.com/acme/shop/issues/12',
    );
    expect(ticketUrl({ ticketUrlTemplate: ISSUE_PAGE, key: 'PAYX-12' })).toBeNull();
  });

  test('Given a key whose part is a path of groups, when it is linked, then the part stays a path, each segment URL-encoded', () => {
    expect(ticketUrl({ ticketUrlTemplate: PATH_PAGE, key: 'acme/platform/shop#12' })).toBe(
      'https://gitlab.com/acme/platform/shop/-/issues/12',
    );
    expect(ticketUrl({ ticketUrlTemplate: PATH_PAGE, key: 'acme/my shop#3' })).toBe(
      'https://gitlab.com/acme/my%20shop/-/issues/3',
    );
  });

  test('Given no page answered, or no key, when a ticket is linked, then there is no link', () => {
    expect(ticketUrl({ ticketUrlTemplate: null, key: 'PAYX-12' })).toBeNull();
    expect(ticketUrl({ ticketUrlTemplate: undefined, key: 'PAYX-12' })).toBeNull();
    expect(ticketUrl({ ticketUrlTemplate: JIRA_PAGE, key: null })).toBeNull();
  });
});
