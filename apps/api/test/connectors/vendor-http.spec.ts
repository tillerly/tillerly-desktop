import { afterEach, describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import type { VendorFailures } from '../../src/connectors/vendors/vendors.interface';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// VendorHttpUtils: one JSON request — the body sent as JSON, the answer parsed by the schema, a
// refusal or an unreachable vendor said by the client's failures —, and `text`, a text body's tail
// by a suffix Range (D163): its whole size, a Range honoured or ignored, beginning on a character,
// three bytes dropped at most, a status the caller names as an empty body.

const http = new VendorHttpUtils(new ErrorUtils(), new OptionalUtils());
const failures: VendorFailures = {
  unreachable: (cause) => new Error(`unreachable: ${cause}`),
  answered: ({ status, text }) => new Error(`answered ${status}: ${text}`),
};

afterEach(() => vi.unstubAllGlobals());

describe('VendorHttpUtils: one JSON request to a vendor’s API', () => {
  test('Given a vendor that answers, when it is asked with a body, then the body is sent as JSON and the answer parsed by the schema', async () => {
    const fetch = vi.fn(() => Promise.resolve(new Response('{"key":"PAY-1"}', { status: 200 })));
    vi.stubGlobal('fetch', fetch);

    const answer = await http.json({
      url: 'https://acme.atlassian.net/rest/api/3/search/jql',
      method: 'POST',
      headers: { Authorization: 'Basic stub' },
      body: { jql: 'project = PAY' },
      schema: z.object({ key: z.string() }),
      failures,
    });

    expect(answer).toStrictEqual({ key: 'PAY-1' });
    expect(fetch).toHaveBeenCalledWith(
      'https://acme.atlassian.net/rest/api/3/search/jql',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Authorization: 'Basic stub',
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: '{"jql":"project = PAY"}',
      }),
    );
  });

  test('Given a vendor that refuses, or that cannot be reached, when it is asked, then the client’s failure says so', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('no scope', { status: 403 })));
    const request = { url: 'https://api.test', headers: {}, schema: z.object({}), failures };

    await expect(http.json(request)).rejects.toThrow('answered 403: no scope');
    vi.stubGlobal('fetch', () => Promise.reject(new Error('ECONNREFUSED')));
    await expect(http.json(request)).rejects.toThrow('unreachable: ECONNREFUSED');
  });

  test.each([
    [401, true],
    [403, true],
    [404, false],
    [undefined, false],
  ])(
    'Given a status %s, when it is asked whether it refused the credential, then it is %s',
    (status, refused) => {
      expect(http.isRefused(status)).toBe(refused);
    },
  );
});

// A tail asked of a vendor: the last `bytes` of the resource at this address.
const tailOf = (bytes: number, emptyStatuses: readonly number[] = []) =>
  http.text({
    url: 'https://api.test/log',
    authHeaders: { Authorization: 'Bearer token' },
    accept: 'text/plain',
    tailBytes: bytes,
    emptyStatuses,
    failures,
  });

// What the stubbed fetch is handed beside the URL: the request's headers, which the tests read.
interface SentInit {
  headers: Headers;
}

describe('VendorHttpUtils.text: one request for the tail of a text body', () => {
  test('Given a vendor that answers a tail with a Content-Range, when it is read, then the tail and the whole size come back, Accept and a suffix Range set', async () => {
    const fetch = vi.fn((_url: string, _init: SentInit) =>
      Promise.resolve(
        new Response('the tail', { status: 206, headers: { 'Content-Range': 'bytes -8/5000' } }),
      ),
    );
    vi.stubGlobal('fetch', fetch);

    const answer = await tailOf(64);

    expect(answer).toStrictEqual({ tail: Buffer.from('the tail'), totalBytes: 5000 });
    const sent = fetch.mock.calls[0][1].headers;
    expect(sent.get('Accept')).toBe('text/plain');
    expect(sent.get('Range')).toBe('bytes=-64');
    expect(sent.get('Authorization')).toBe('Bearer token');
  });

  test('Given a vendor that answers the whole body with no Content-Range, when it is read, then the whole size is the body’s, in bytes', async () => {
    // "✓ ok" is 6 bytes in UTF-8 and 4 characters.
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('✓ ok', { status: 200 })));

    expect(await tailOf(64)).toStrictEqual({ tail: Buffer.from('✓ ok'), totalBytes: 6 });
  });

  test('Given a vendor that ignores the Range, when a tail is read, then the last bytes asked are kept, of the whole size', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('✓ first\n✗ last', { status: 200 })));

    expect(await tailOf(8)).toStrictEqual({ tail: Buffer.from('✗ last'), totalBytes: 18 });
  });

  test('Given a Range honoured from inside a character, when the tail is read, then it begins on the next character', async () => {
    // The last 5 bytes of "…✓ ok": the last 2 of "✓" (3 bytes), then " ok".
    const body = Buffer.from('✓ ok', 'utf8').subarray(-5);
    vi.stubGlobal('fetch', () =>
      Promise.resolve(
        new Response(body, { status: 206, headers: { 'Content-Range': 'bytes 95-99/100' } }),
      ),
    );

    expect(await tailOf(5)).toStrictEqual({ tail: Buffer.from(' ok'), totalBytes: 100 });
  });

  test('Given a vendor that ignores the Range, when the tail asked cuts a character, then it begins on the next character', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('first ✗ last', { status: 200 })));

    expect((await tailOf(6)).tail.toString('utf8')).toBe(' last');
  });

  test('Given bytes that are no text — more than a character’s inside bytes in a row —, when the tail is read, then three are dropped at most', async () => {
    const body = Buffer.from([0x80, 0x80, 0x80, 0x80, 0x80, 0x41]);
    vi.stubGlobal('fetch', () => Promise.resolve(new Response(body, { status: 200 })));

    expect((await tailOf(6)).tail).toStrictEqual(Buffer.from([0x80, 0x80, 0x41]));
  });

  test('Given a status the caller names as an empty body, when the tail is read, then nothing is read and nothing fails', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 416 })));

    expect(await tailOf(64, [416])).toStrictEqual({ tail: Buffer.alloc(0), totalBytes: 0 });
  });

  test('Given a vendor that refuses, when a log is read, then the failure says so — the same status no empty body unless the caller names it', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('no scope', { status: 403 })));

    await expect(tailOf(64)).rejects.toThrow('answered 403: no scope');
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 416 })));
    await expect(tailOf(64)).rejects.toThrow('answered 416');
  });
});
