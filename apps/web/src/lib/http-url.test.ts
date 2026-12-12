import { describe, expect, test } from 'vitest';
import { isHttpUrl } from './http-url';

// The one shape the dashboard makes a link of: an http or https URL is one; a `javascript:` or
// `data:` URL, another scheme, or a text that only holds a URL is not.

describe('isHttpUrl', () => {
  test('Given an http or https URL, when it is read, then it is one; any other scheme or text is not', () => {
    expect(
      [
        'https://bitbucket.org/acme/checkout/pull-requests/42',
        'http://127.0.0.1:4100',
        'javascript:alert(1)',
        'data:text/html,hi',
        'see https://example.com',
      ].map(isHttpUrl),
    ).toEqual([true, true, false, false, false]);
  });
});
