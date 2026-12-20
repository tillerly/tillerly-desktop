import { describe, expect, test } from 'vitest';
import { ServerNameUtils } from '../../src/egress/utils/server-name.utils';
import { clientHelloOf } from './client-hello-fixtures';

// `ServerNameUtils` (D133): the first bytes of a tunnel read before any reaches its host — a ClientHello
// of Node's TLS and the server name it asks for, none for an address; bytes that are no TLS; a
// ClientHello not whole yet, then cut past what one record holds, cut over records or malformed — and
// the refusal: a server name that is not the tunnel's host, or that cannot be read.

const names = new ServerNameUtils();

describe('ServerNameUtils: the server name a tunnel’s TLS asks for (D133)', () => {
  test('Given a ClientHello asking for a host, when it is read, then its server name is that host, in lower case', async () => {
    const hello = await clientHelloOf('API.GitHub.com');

    expect(names.readingOf(hello)).toEqual({ kind: 'hello', serverName: 'api.github.com' });
  });

  test('Given a ClientHello to an address, when it is read, then it asks for no server name', async () => {
    const hello = await clientHelloOf(undefined);

    expect(names.readingOf(hello)).toEqual({ kind: 'hello', serverName: null });
  });

  test('Given a ClientHello not whole yet, when each of its first bytes is read, then more is awaited', async () => {
    const hello = await clientHelloOf('registry.npmjs.org');

    expect(names.readingOf(Buffer.alloc(0))).toEqual({ kind: 'more' });
    expect(names.readingOf(hello.subarray(0, 3))).toEqual({ kind: 'more' });
    expect(names.readingOf(hello.subarray(0, hello.length - 1))).toEqual({ kind: 'more' });
  });

  test.each([
    ['an HTTP request', Buffer.from('GET / HTTP/1.1\r\n')],
    ["SSH's banner", Buffer.from('SSH-2.0-OpenSSH_9.6\r\n')],
  ])('Given %s, when it is read, then it is no TLS', (_what, bytes) => {
    expect(names.readingOf(bytes)).toEqual({ kind: 'other' });
  });

  test.each([
    ['a record longer than TLS allows', Buffer.from([0x16, 0x03, 0x01, 0x48, 0x01])],
    [
      'a record that is no ClientHello',
      Buffer.from([0x16, 0x03, 0x01, 0x00, 0x04, 0x02, 0x00, 0x00, 0x00]),
    ],
    [
      'a ClientHello longer than its record (cut over two)',
      Buffer.from([0x16, 0x03, 0x01, 0x00, 0x04, 0x01, 0x00, 0x01, 0x00]),
    ],
    [
      'a ClientHello whose fields run past its end',
      Buffer.from([0x16, 0x03, 0x01, 0x00, 0x06, 0x01, 0x00, 0x00, 0x02, 0x03, 0x03]),
    ],
  ])('Given %s, when it is read, then it cannot be read', (_what, bytes) => {
    expect(names.readingOf(bytes)).toEqual({ kind: 'broken' });
  });

  test.each([
    ['its own host', null, { kind: 'hello', serverName: 'registry.test' }],
    ['no server name', 'unreachable_host', { kind: 'hello', serverName: null }],
    ['bytes that are no TLS', null, { kind: 'other' }],
    [
      'a code host behind its address',
      'unreachable_host',
      { kind: 'hello', serverName: 'api.github.com' },
    ],
    ['another host', 'unreachable_host', { kind: 'hello', serverName: 'elsewhere.test' }],
    ['a handshake that cannot be read', 'unreachable_host', { kind: 'broken' }],
  ] as const)(
    'Given a tunnel to registry.test whose client sent %s, when it is checked, then the refusal is %s',
    (_what, refusal, reading) => {
      expect(names.refusalOf(reading, 'registry.test')).toBe(refusal);
    },
  );

  test.each([
    ['an address, and no server name', '140.82.121.10', { kind: 'hello', serverName: null }, null],
    [
      'an address, and a name',
      '140.82.121.10',
      { kind: 'hello', serverName: 'api.github.com' },
      'unreachable_host',
    ],
  ] as const)(
    'Given a tunnel to %s, when it is checked, then the refusal is as expected: an address has no server name',
    (_what, host, reading, refusal) => {
      expect(names.refusalOf(reading, host)).toBe(refusal);
    },
  );

  test.each([
    ['Encrypted Client Hello', 0xfe0d],
    ['ESNI, its draft', 0xffce],
  ])(
    'Given a ClientHello asking for its own host that carries %s, when it is read, then it cannot be read: the name the host is asked for is hidden',
    async (_what, extension) => {
      const hello = await clientHelloOf('registry.test');
      const added = Buffer.from([extension >> 8, extension & 0xff, 0x00, 0x00]);

      expect(names.readingOf(withExtension(hello, added))).toEqual({ kind: 'broken' });
    },
  );
});

// A ClientHello with one extension more at the end of its extensions, its lengths written again.
const withExtension = (hello: Buffer, extension: Buffer): Buffer => {
  const grown = Buffer.concat([hello, extension]);
  const record = grown.subarray(5);
  grown.writeUInt16BE(record.length, 3);
  record.writeUIntBE(record.length - 4, 1, 3);
  let at = 4 + 2 + 32;
  at += 1 + record.readUInt8(at);
  at += 2 + record.readUInt16BE(at);
  at += 1 + record.readUInt8(at);
  record.writeUInt16BE(record.readUInt16BE(at) + extension.length, at);
  return grown;
};
