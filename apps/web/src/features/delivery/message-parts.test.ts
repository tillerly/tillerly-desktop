import { describe, expect, test } from 'vitest';
import { messagePartsOf } from './message-parts';

// The links of a human action's message: a URL in the middle a part of its own between the text, a
// message that is only a URL one link with no empty text, the same URL twice each with its own
// position, and a `javascript:` address kept as text.

describe('the links of a message', () => {
  test('Given a message with the create-PR link in the middle, when it is split, then the link is a part of its own between the text', () => {
    // given
    const message =
      'Open the PR of PAYX-1423: https://bitbucket.org/acme/acme-loan-checkout-web/pull-requests/new?source=fix/PAYX-1423 then tick this item.';

    // when
    const parts = messagePartsOf(message);

    // then
    expect(parts).toEqual([
      { kind: 'text', text: 'Open the PR of PAYX-1423: ', at: 0 },
      {
        kind: 'url',
        text: 'https://bitbucket.org/acme/acme-loan-checkout-web/pull-requests/new?source=fix/PAYX-1423',
        at: 26,
      },
      { kind: 'text', text: ' then tick this item.', at: 114 },
    ]);
  });

  test('Given a message that is only a URL, when it is split, then it is one link and no empty text', () => {
    expect(messagePartsOf('https://acme.atlassian.net/browse/PAYX-1423')).toEqual([
      { kind: 'url', text: 'https://acme.atlassian.net/browse/PAYX-1423', at: 0 },
    ]);
  });

  test('Given the same URL twice, when it is split, then each part has its own position', () => {
    const parts = messagePartsOf('http://a.example http://a.example');

    expect(parts.map((part) => part.at)).toEqual([0, 16, 17]);
  });

  test('Given a javascript: address, when it is split, then it stays text', () => {
    expect(messagePartsOf('Click javascript:alert(1)')).toEqual([
      { kind: 'text', text: 'Click javascript:alert(1)', at: 0 },
    ]);
  });
});
