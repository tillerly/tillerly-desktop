import { describe, expect, test } from 'vitest';
import { ProxyTargetUtils } from '../../src/egress/utils/proxy-target.utils';

// `ProxyTargetUtils` (D133): where a request to the Runner's proxy goes — a CONNECT's host and
// port, an IPv6 address, a port out of range; a plain request's host, port, path and authority,
// port 80 by default, `https:` and origin form refused —; the headers sent on, `Host` the authority
// checked and the hop-by-hop dropped both ways, those a `Connection` names too, `Transfer-Encoding`
// kept on a request and dropped on an answer; and a SOCKS 4 or 5 greeting told apart from bytes
// that are malformed.

const targets = new ProxyTargetUtils();

// An error of node:http's `clientError`, with the bytes it could not read.
class ClientError extends Error {
  constructor(readonly rawPacket: Buffer | undefined) {
    super('Parse Error');
  }
}

describe('ProxyTargetUtils: where a request to the Runner’s proxy goes (D133)', () => {
  test('Given a CONNECT to a host and port, when it is read, then it is a tunnel there, its host lower-cased and its trailing dot dropped', () => {
    expect(targets.tunnelOf('Registry.NPMJS.org.:443')).toEqual({
      host: 'registry.npmjs.org',
      port: 443,
    });
  });

  test('Given a CONNECT to an IPv6 address in brackets, when it is read, then its host is the address without them', () => {
    expect(targets.tunnelOf('[::1]:5432')).toEqual({ host: '::1', port: 5432 });
  });

  test.each([
    ['a port out of range', 'host:70000'],
    ['a host that is no name', 'ho$t:443'],
    ['no port', 'host'],
  ])('Given a CONNECT to %s, when it is read, then it is no tunnel', (_case, authority) => {
    expect(targets.tunnelOf(authority)).toBeNull();
  });

  test('Given a plain HTTP request in absolute form, when it is read, then it goes to its host and port, asking its path in origin form with the URL’s authority', () => {
    expect(targets.requestOf('http://Registry.test:8080/pkg?v=1')).toEqual({
      host: 'registry.test',
      port: 8080,
      path: '/pkg?v=1',
      authority: 'registry.test:8080',
    });
  });

  test('Given a plain HTTP URL with no port, when it is read, then its port is 80', () => {
    expect(targets.requestOf('http://example.test/')).toMatchObject({ port: 80 });
  });

  test.each([
    ['an https URL in absolute form', 'https://example.test/'],
    ['a request in origin form', '/path'],
    ['a URL to an IPv6 address out of range', 'http://[::1]:70000/'],
  ])('Given %s, when it is read, then it is no request to a proxy', (_case, target) => {
    expect(targets.requestOf(target)).toBeNull();
  });

  test('Given a request’s raw headers, when they are sent on, then its Host is the authority checked and the proxy’s and the connection’s headers are dropped — those its Connection names too —, the others kept in order, its Transfer-Encoding with them', () => {
    expect(
      targets.requestHeadersOf(
        [
          'Host',
          'elsewhere.test',
          'Proxy-Authorization',
          'Basic eA==',
          'Proxy-Connection',
          'keep-alive',
          'Accept',
          '*/*',
          'Connection',
          'keep-alive, X-Hop',
          'X-Hop',
          'b',
          'Transfer-Encoding',
          'chunked',
          'X-Trace',
          'a',
        ],
        'registry.test:8080',
      ),
    ).toEqual([
      'Host',
      'registry.test:8080',
      'Accept',
      '*/*',
      'Transfer-Encoding',
      'chunked',
      'X-Trace',
      'a',
    ]);
  });

  test('Given an answer’s raw headers, when they are sent back, then the connection’s headers and its Transfer-Encoding are dropped and the others kept', () => {
    expect(
      targets.responseHeadersOf([
        'Content-Type',
        'text/plain',
        'Connection',
        'close',
        'Keep-Alive',
        'timeout=5',
        'Transfer-Encoding',
        'chunked',
        'Set-Cookie',
        'a=1',
        'Set-Cookie',
        'b=2',
      ]),
    ).toEqual(['Content-Type', 'text/plain', 'Set-Cookie', 'a=1', 'Set-Cookie', 'b=2']);
  });

  test.each([
    ['a SOCKS 5 greeting', Buffer.from([0x05, 0x01, 0x00]), 'socks'],
    ['a SOCKS 4 greeting', Buffer.from([0x04, 0x01, 0x00, 0x50]), 'socks'],
    ['bytes that are no HTTP', Buffer.from('HELLO\r\n\r\n', 'latin1'), 'malformed'],
    ['no bytes (a timeout, a reset)', undefined, 'malformed'],
  ])(
    'Given a connection node:http could not read, with %s, when it is told apart, then it is %s',
    (_case, packet, rejection) => {
      expect(targets.rejectionOf(new ClientError(packet))).toBe(rejection);
    },
  );
});
