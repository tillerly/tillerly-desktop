import { EGRESS_CONFIG } from '../sessions/local-runner-fixtures';
import { request, type ClientRequest } from 'node:http';
import { connect, createServer, isIP, type Server, type Socket } from 'node:net';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { EgressProxyServer } from '../../src/egress/egress-proxy.server';
import { EgressService } from '../../src/egress/egress.service';
import type {
  DestinationAsking,
  ResolvedAddress,
  UpstreamRequest,
} from '../../src/egress/egress.interface';
import type { MachineConfirmationsService } from '../../src/confirmations/machine-confirmations.service';
import type { HarnessPermissionPrompt } from '../../src/harnesses/harnesses.interface';
import { permissionSessionOf, permissionsOver, until } from '../permissions/permission-fixtures';
import { Upstream } from '../../src/egress/upstream.port';
import { DestinationsUtils } from '../../src/egress/utils/destinations.utils';
import { EgressRulesUtils } from '../../src/egress/utils/egress-rules.utils';
import { ProxyTargetUtils } from '../../src/egress/utils/proxy-target.utils';
import { ServerNameUtils } from '../../src/egress/utils/server-name.utils';
import { clientHelloOf } from './client-hello-fixtures';

// `EgressService` (D133, D154), on real sockets: a loopback destination its member allows within
// the hold tunnelled, one past the hold refused `403` saying to try again and passing at the next
// attempt once answered, one allowed for the session passing at once, the local API's port, the
// metadata and a code host refused asking nobody, a session that asks nothing refused at once; a
// tunnel opened to the address resolved; a plain request sent on in origin form, its `Host` the
// URL's, its answer back without the connection's headers; a GET with a chunked body sent on
// chunked; two requests on one connection, the second refused; a request in origin form, an
// `https:` URL, a CONNECT with no port, bytes that are no HTTP and a head too long answered `400`;
// a code host's host, the loopback by name, by a name resolving to it and by its address, the
// cloud's metadata refused `403` with their rule and told once; a code host by its address, by a name
// of the Policy resolving to it and by what a name never reached resolved to when the proxy opened
// refused, never asked, a registry sharing its addresses tunnelled; a tunnel whose TLS asks for
// another host closed before its bytes reach it, one asking for its own host carried; a SOCKS greeting
// closed; a host not resolved answered `502`; no proxy for a sandbox that reaches no host nor for a session with none;
// a closed proxy reached by nothing.
//
// The network as the proxy sees it: names resolved by a table, and every connection to a public
// address reaching the test's own server instead — the proxy refuses the loopback, so the server it
// reaches stands behind an address it does not.
class TableUpstream extends Upstream {
  readonly connected: string[] = [];
  // Every name the proxy looked up, in order: a refused one never is (D202).
  readonly looked: string[] = [];
  // Every name never reached the proxy resolved when it opened.
  readonly resolvedWhenOpened: string[] = [];

  constructor(
    private readonly table: Readonly<Partial<Record<string, ResolvedAddress>>>,
    private readonly serverPort: () => number,
  ) {
    super();
  }

  // An address is its own, as the machine's resolver answers it.
  resolve(host: string): Promise<ResolvedAddress> {
    this.looked.push(host);
    const resolved = isIP(host) === 0 ? this.table[host] : { address: host, family: isIP(host) };
    return resolved ? Promise.resolve(resolved) : Promise.reject(new Error('ENOTFOUND'));
  }

  // A name never reached: its addresses by the table, none for a name it does not hold.
  resolveAll(host: string): Promise<ResolvedAddress[]> {
    this.resolvedWhenOpened.push(host);
    const resolved = this.table[host];
    return resolved ? Promise.resolve([resolved]) : Promise.reject(new LookupFailure());
  }

  connect(address: string, port: number): Socket {
    this.connected.push(`${address}:${port}`);
    return connect({ host: '127.0.0.1', port: this.serverPort() });
  }

  request({ address, port, method, path, headers }: UpstreamRequest): ClientRequest {
    this.connected.push(`${address}:${port}`);
    return request({
      host: '127.0.0.1',
      port: this.serverPort(),
      method,
      path,
      headers,
      agent: false,
      setHost: false,
    });
  }
}

// What the machine's resolver fails with for a name it does not know.
class LookupFailure extends Error {
  readonly syscall = 'getaddrinfo';

  constructor() {
    super('getaddrinfo ENOTFOUND');
  }
}

const TABLE: Record<string, ResolvedAddress> = {
  'registry.test': { address: '203.0.113.10', family: 4 },
  localhost: { address: '127.0.0.1', family: 4 },
  'registry.yarnpkg.com': { address: '127.0.0.1', family: 4 },
  'metadata.test': { address: '169.254.169.254', family: 4 },
  'registry.npmjs.org': { address: '203.0.113.20', family: 4 },
  'objects.githubusercontent.com': { address: '203.0.113.21', family: 4 },
  'elsewhere.test': { address: '203.0.113.30', family: 4 },
  'fronted.test': { address: '140.82.121.5', family: 4 },
  'codeload.github.com': { address: '140.82.121.10', family: 4 },
  'git.acme.test': { address: '203.0.113.40', family: 4 },
  'alias.test': { address: '203.0.113.40', family: 4 },
};
const UNREACHABLE = ['bitbucket.org', '*.bitbucket.org', 'git.acme.test'];
// The member's Policy of the sessions below: registry.test, on the ports the tests ask it on (D202).
const POLICY_DESTINATIONS = [
  { host: 'registry.test', port: 443 },
  { host: 'registry.test', port: 80 },
  { host: 'metadata.test', port: 5432 },
  { host: 'nowhere.test', port: 443 },
  { host: 'fronted.test', port: 443 },
  { host: 'alias.test', port: 443 },
  { host: '140.82.121.5', port: 443 },
];
const NOT_ALLOWED_RULE =
  "this host is not a registry a session reaches, nor a destination of the member's Policy: add it on Policies";

let upstreamServer: Server;
let received: string[];
let upstream: TableUpstream;
let egress: EgressService;
let told: string[];

beforeEach(async () => {
  received = [];
  told = [];
  // A host that records the first bytes it was sent, then answers a plain request `200 ok` and echoes
  // anything else.
  upstreamServer = createServer((socket) => {
    socket.once('data', (chunk) => {
      const text = chunk.toString('latin1');
      received.push(text);
      socket.end(
        text.startsWith('GET ')
          ? 'HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\nX-Upstream: yes\r\n\r\nok'
          : `echo:${text}`,
      );
    });
  });
  await new Promise<void>((resolve) => upstreamServer.listen(0, '127.0.0.1', resolve));
  const address = upstreamServer.address();
  upstream = new TableUpstream(TABLE, () =>
    typeof address === 'object' && address ? address.port : 0,
  );
  const destinations = new DestinationsUtils();
  egress = new EgressService(
    EGRESS_CONFIG,
    new EgressProxyServer(
      new ProxyTargetUtils(),
      new EgressRulesUtils(),
      destinations,
      upstream,
      new ErrorUtils(),
      new ServerNameUtils(),
    ),
    destinations,
    new ErrorUtils(),
  );
});

afterEach(async () => {
  await new Promise<void>((resolve) => upstreamServer.close(() => resolve()));
});

// A session that asks nothing of its member: what its proxy refuses, it refuses as before D154.
const NOT_ASKING: DestinationAsking = {
  asks: false,
  holdMs: 0,
  ask: () => Promise.reject(new Error('a session that asks nothing is never asked for')),
};

const open = (asking: DestinationAsking = NOT_ASKING) =>
  egress.open({
    runId: 'run-1',
    mode: 'confined',
    unreachableHosts: UNREACHABLE,
    allowedDestinations: POLICY_DESTINATIONS,
    onRefused: (message) => told.push(message),
    asking,
  });

// Everything the proxy answers a client that sent `text` and then waited for it to close.
const exchange = (port: number, text: string | Buffer): Promise<string> =>
  new Promise((resolve, reject) => {
    const socket = connect({ host: '127.0.0.1', port });
    let answer = '';
    socket.on('data', (chunk) => {
      answer = answer.concat(chunk.toString('latin1'));
    });
    socket.on('close', () => resolve(answer));
    socket.on('error', reject);
    socket.write(text);
  });

describe('EgressService: the Runner’s proxy of a confined session (D133)', () => {
  test('Given a CONNECT to an allowed host, when it is asked, then the tunnel opens to the address resolved and carries the bytes as they are', async () => {
    const { port } = await open();

    const answer = await exchange(port ?? 0, 'CONNECT registry.test:443 HTTP/1.1\r\n\r\nTLS-HELLO');

    expect(answer).toBe('HTTP/1.1 200 Connection Established\r\n\r\necho:TLS-HELLO');
    expect(upstream.connected).toEqual(['203.0.113.10:443']);
    await egress.close('run-1');
  });

  test('Given a plain HTTP request, when it is asked, then the host receives it in origin form, its Host the URL’s, with no proxy header, and its answer comes back without the connection’s headers', async () => {
    const { port } = await open();

    const answer = await exchange(
      port ?? 0,
      'GET http://registry.test/pkg HTTP/1.1\r\nHost: elsewhere.test\r\nProxy-Authorization: Basic eA==\r\nConnection: close\r\n\r\n',
    );

    expect(received).toEqual([
      'GET /pkg HTTP/1.1\r\nHost: registry.test\r\nConnection: close\r\n\r\n',
    ]);
    expect(upstream.connected).toEqual(['203.0.113.10:80']);
    expect(answer).toMatch(/^HTTP\/1\.1 200 OK\r\n/);
    expect(answer).toContain('X-Upstream: yes\r\n');
    expect(answer.endsWith('\r\n\r\nok')).toBe(true);
    await egress.close('run-1');
  });

  test('Given a GET with a chunked body, when it is sent on, then the host receives it chunked, framed as it came', async () => {
    const { port } = await open();

    await exchange(
      port ?? 0,
      'GET http://registry.test/q HTTP/1.1\r\nHost: registry.test\r\nTransfer-Encoding: chunked\r\nConnection: close\r\n\r\n2\r\nhi\r\n0\r\n\r\n',
    );

    expect(received.join('')).toMatch(
      /^GET \/q HTTP\/1\.1\r\nHost: registry\.test\r\nTransfer-Encoding: chunked\r\n[\s\S]*\r\n\r\n2\r\nhi\r\n/,
    );
    await egress.close('run-1');
  });

  test('Given two plain requests on one connection, when the second goes to a host never reached, then the first is sent on and the second refused 403: every request of a connection is checked', async () => {
    const { port } = await open();

    const answer = await exchange(
      port ?? 0,
      'GET http://registry.test/a HTTP/1.1\r\nHost: registry.test\r\n\r\nGET http://bitbucket.org/ HTTP/1.1\r\nHost: bitbucket.org\r\nConnection: close\r\n\r\n',
    );

    expect(answer).toMatch(/^HTTP\/1\.1 200 OK\r\n[\s\S]*\r\n\r\nokHTTP\/1\.1 403 Forbidden\r\n/);
    expect(upstream.connected).toEqual(['203.0.113.10:80']);
    expect(told).toEqual([
      'Refused by the machine: bitbucket.org:80 — a session never reaches this host',
    ]);
    await egress.close('run-1');
  });

  test.each([
    ['a request in origin form', 'GET /pkg HTTP/1.1\r\nHost: registry.test\r\n\r\n'],
    ['an https URL in absolute form', 'GET https://registry.test/ HTTP/1.1\r\n\r\n'],
    ['a CONNECT with no port', 'CONNECT registry.test HTTP/1.1\r\n\r\n'],
    ['bytes that are no HTTP', 'HELLO\r\n\r\n'],
    [
      'a head longer than the proxy reads',
      `CONNECT registry.test:443 HTTP/1.1\r\nX: ${'a'.repeat(17_000)}\r\n\r\n`,
    ],
  ])(
    'Given %s, when it arrives, then it is answered 400 and nothing is connected',
    async (_case, text) => {
      const { port } = await open();

      const answer = await exchange(port ?? 0, text);

      expect(answer).toMatch(/^HTTP\/1\.1 400 Bad Request\r\n/);
      expect(
        answer.endsWith("The machine's proxy reads CONNECT host:port, or an absolute http:// URL"),
      ).toBe(true);
      expect(upstream.connected).toEqual([]);
      expect(told).toEqual([]);
      await egress.close('run-1');
    },
  );

  test.each([
    ['a host of the code host', 'bitbucket.org', 5432, 'a session never reaches this host'],
    ['the loopback by its name, no destination naming it', 'localhost', 5432, NOT_ALLOWED_RULE],
    ['the loopback by its address, no destination naming it', '127.0.0.1', 5432, NOT_ALLOWED_RULE],
    [
      'a registry whose name resolves to the loopback',
      'registry.yarnpkg.com',
      443,
      'the loopback is out of reach of a session',
    ],
    [
      'the cloud’s metadata, a destination of the Policy though',
      'metadata.test',
      5432,
      'a link-local address (where a cloud serves its metadata) is out of reach of a session',
    ],
  ] as const)(
    'Given a CONNECT to %s, when it is asked, then it is refused 403 with its rule, nothing is connected, and the refusal is told once in the log',
    async (_case, host, hostPort, rule) => {
      const { port } = await open();

      const first = await exchange(port ?? 0, `CONNECT ${host}:${hostPort} HTTP/1.1\r\n\r\n`);
      await exchange(port ?? 0, `CONNECT ${host}:${hostPort} HTTP/1.1\r\n\r\n`);

      expect(first).toMatch(/^HTTP\/1\.1 403 Forbidden\r\n/);
      expect(first.endsWith(`Refused by the machine: ${rule}`)).toBe(true);
      expect(upstream.connected).toEqual([]);
      expect(told).toEqual([`Refused by the machine: ${host}:${hostPort} — ${rule}`]);
      const report = await egress.close('run-1');
      expect(report.destinations).toEqual([
        expect.objectContaining({ host, port: hostPort, connections: 2 }),
      ]);
      expect(report.destinations[0].refused).not.toBeNull();
    },
  );

  test('Given a host the network’s closure refuses, when a session asks for it, then its name is never looked up: no DNS server hears what a session put in it (D202)', async () => {
    const { port } = await open();

    await exchange(port ?? 0, 'CONNECT the-secret.elsewhere.test:443 HTTP/1.1\r\n\r\n');
    await exchange(port ?? 0, 'CONNECT registry.npmjs.org:443 HTTP/1.1\r\n\r\nA');

    expect(upstream.looked).toEqual(['registry.npmjs.org']);
    await egress.close('run-1');
  });

  test('Given a SOCKS greeting, when it arrives, then the connection is closed and the refusal told once', async () => {
    const { port } = await open();

    const answer = await exchange(port ?? 0, Buffer.from([0x05, 0x01, 0x00]));

    expect(answer).toBe('');
    expect(told).toEqual([
      "Refused by the machine: a SOCKS connection — the machine's proxy speaks HTTP only",
    ]);
    await egress.close('run-1');
  });

  test('Given a host that is no registry and no destination of the Policy, when a session that asks nothing connects to it, then it is refused 403 with its rule, told once, and counted refused not_allowed (D202)', async () => {
    const { port } = await open();

    const answer = await exchange(port ?? 0, 'CONNECT elsewhere.test:443 HTTP/1.1\r\n\r\n');

    expect(answer).toMatch(/^HTTP\/1\.1 403 Forbidden\r\n/);
    expect(upstream.connected).toEqual([]);
    expect(told).toEqual([`Refused by the machine: elsewhere.test:443 — ${NOT_ALLOWED_RULE}`]);
    expect((await egress.close('run-1')).destinations).toEqual([
      expect.objectContaining({ host: 'elsewhere.test', port: 443, refused: 'not_allowed' }),
    ]);
  });

  test('Given a registry of the list, when a session connects to it on 443 — a name below a `*.` of the list too —, then the tunnel opens; on another port it is refused not_allowed (D202)', async () => {
    const { port } = await open();

    const npm = await exchange(port ?? 0, 'CONNECT registry.npmjs.org:443 HTTP/1.1\r\n\r\nA');
    const github = await exchange(
      port ?? 0,
      'CONNECT objects.githubusercontent.com:443 HTTP/1.1\r\n\r\nB',
    );
    const plain = await exchange(port ?? 0, 'CONNECT registry.npmjs.org:80 HTTP/1.1\r\n\r\n');

    expect(npm).toBe('HTTP/1.1 200 Connection Established\r\n\r\necho:A');
    expect(github).toBe('HTTP/1.1 200 Connection Established\r\n\r\necho:B');
    expect(plain).toMatch(/^HTTP\/1\.1 403 Forbidden\r\n/);
    expect(upstream.connected).toEqual(['203.0.113.20:443', '203.0.113.21:443']);
    await egress.close('run-1');
  });

  test('Given a host that cannot be resolved, when it is asked, then the client is answered 502 and the destination counted, not refused', async () => {
    const { port } = await open();

    const answer = await exchange(port ?? 0, 'CONNECT nowhere.test:443 HTTP/1.1\r\n\r\n');

    expect(answer).toMatch(/^HTTP\/1\.1 502 Bad Gateway\r\n/);
    expect((await egress.close('run-1')).destinations).toEqual([
      expect.objectContaining({ host: 'nowhere.test', connections: 1, refused: null }),
    ]);
  });

  test('Given a session whose sandbox reaches no host, or that runs no command, when its egress opens, then it has no proxy, and its report says its mode with no destination', async () => {
    const handles = [
      await egress.open({
        runId: 'run-2',
        mode: 'read_only',
        unreachableHosts: ['*'],
        allowedDestinations: [],
        onRefused: () => undefined,
        asking: NOT_ASKING,
      }),
      await egress.open({
        runId: 'run-3',
        mode: 'none',
        unreachableHosts: [],
        allowedDestinations: [],
        onRefused: () => undefined,
        asking: NOT_ASKING,
      }),
    ];

    expect(handles).toEqual([{ port: null }, { port: null }]);
    expect([await egress.close('run-2'), await egress.close('run-3')]).toEqual([
      { mode: 'read_only', destinations: [], otherDestinations: 0 },
      { mode: 'none', destinations: [], otherDestinations: 0 },
    ]);
  });

  test('Given a session’s proxy closed, when a command connects to its port, then nothing answers, and closing it again is refused', async () => {
    const { port } = await open();
    await egress.close('run-1');

    await expect(
      exchange(port ?? 0, 'CONNECT registry.test:443 HTTP/1.1\r\n\r\n'),
    ).rejects.toThrow();
    await expect(egress.close('run-1')).rejects.toThrow('No proxy is open for run run-1');
  });
});

describe('EgressService: a destination asked of the member while the proxy holds it (D154)', () => {
  // The session's Permission requests, its API never reached: a test reads what it asked and answers
  // as the stream would.
  const asking = () => {
    const permissions = permissionsOver({} as MachineConfirmationsService);
    permissions.requests.open(
      permissionSessionOf({} as HarnessPermissionPrompt, told, new AbortController().signal),
    );
    const held: DestinationAsking = {
      asks: true,
      holdMs: 150,
      ask: (destination, hold) => permissions.requests.destination('run-1', destination, hold),
    };
    return { permissions, held };
  };

  test('Given a CONNECT to the loopback, when its member allows it while the proxy holds it, then the tunnel opens to it, and the request named it as host:port', async () => {
    const { permissions, held } = asking();
    const { port } = await open({ asks: true, holdMs: 5_000, ask: held.ask });

    const answer = exchange(port ?? 0, 'CONNECT localhost:5432 HTTP/1.1\r\n\r\nPG');
    await until(() => permissions.asked().length === 1);
    const [request] = permissions.asked();
    permissions.requests.answered({ runId: 'run-1', requestId: request.id, answer: 'once' });

    expect(await answer).toBe('HTTP/1.1 200 Connection Established\r\n\r\necho:PG');
    expect(request).toEqual({
      id: request.id,
      kind: 'destination',
      target: 'localhost:5432',
      detail: null,
    });
    expect(upstream.connected).toEqual(['127.0.0.1:5432']);
    await egress.close('run-1');
  });

  test('Given a host the network’s closure refuses, when its member allows it once while the proxy holds it, then the tunnel opens to it, the request naming it as host:port (D202)', async () => {
    const { permissions, held } = asking();
    const { port } = await open({ asks: true, holdMs: 5_000, ask: held.ask });

    const answer = exchange(port ?? 0, 'CONNECT elsewhere.test:443 HTTP/1.1\r\n\r\nX');
    await until(() => permissions.asked().length === 1);
    const [request] = permissions.asked();
    permissions.requests.answered({ runId: 'run-1', requestId: request.id, answer: 'once' });

    expect(await answer).toBe('HTTP/1.1 200 Connection Established\r\n\r\necho:X');
    expect(request).toEqual({
      id: request.id,
      kind: 'destination',
      target: 'elsewhere.test:443',
      detail: null,
    });
    expect(upstream.connected).toEqual(['203.0.113.30:443']);
    await egress.close('run-1');
  });

  test('Given a CONNECT to the loopback nobody answers, when the hold is over, then it is refused 403 saying to try again, the request stays pending, and once the member answers once the next attempt passes — and the one after asks again', async () => {
    const { permissions, held } = asking();
    const { port } = await open(held);

    const first = await exchange(port ?? 0, 'CONNECT localhost:5432 HTTP/1.1\r\n\r\n');
    expect(first).toMatch(/^HTTP\/1\.1 403 Forbidden\r\n/);
    // The proxy's words in UTF-8, as the client reads them.
    expect(
      Buffer.from(first, 'latin1')
        .toString('utf8')
        .endsWith(
          'Refused by the machine: localhost:5432 — asked your member: try again once they answer',
        ),
    ).toBe(true);
    expect(upstream.connected).toEqual([]);
    const [request] = permissions.asked();
    permissions.requests.answered({ runId: 'run-1', requestId: request.id, answer: 'once' });

    const second = await exchange(port ?? 0, 'CONNECT localhost:5432 HTTP/1.1\r\n\r\nPG');
    const third = await exchange(port ?? 0, 'CONNECT localhost:5432 HTTP/1.1\r\n\r\n');

    expect(second).toBe('HTTP/1.1 200 Connection Established\r\n\r\necho:PG');
    expect(third).toMatch(/^HTTP\/1\.1 403 Forbidden\r\n/);
    expect(permissions.asked()).toHaveLength(2);
    expect(told).toContain(
      'Refused by the machine: localhost:5432 — asked your member: try again once they answer',
    );
    await egress.close('run-1');
  });

  test('Given a destination its member allowed for the session, when the session connects again, then it passes at once, asking nobody', async () => {
    const { permissions, held } = asking();
    const { port } = await open({ asks: true, holdMs: 5_000, ask: held.ask });
    const first = exchange(port ?? 0, 'CONNECT localhost:5432 HTTP/1.1\r\n\r\nA');
    await until(() => permissions.asked().length === 1);
    permissions.requests.answered({
      runId: 'run-1',
      requestId: permissions.asked()[0].id,
      answer: 'session',
    });
    await first;

    const again = await exchange(port ?? 0, 'CONNECT localhost:5432 HTTP/1.1\r\n\r\nB');

    expect(again).toBe('HTTP/1.1 200 Connection Established\r\n\r\necho:B');
    expect(permissions.asked()).toHaveLength(1);
    await egress.close('run-1');
  });

  test.each([
    ['the local API’s port, which no rule opens', 'localhost:4100', NOT_ALLOWED_RULE],
    [
      'the cloud’s metadata, a destination of the Policy though',
      'metadata.test:5432',
      'a link-local address (where a cloud serves its metadata) is out of reach of a session',
    ],
    ['a host of the code host', 'bitbucket.org:443', 'a session never reaches this host'],
  ])(
    'Given a CONNECT to %s, when the session asks, then it is refused at once with its rule, asking nobody',
    async (_case, destination, rule) => {
      const { permissions, held } = asking();
      const { port } = await open(held);

      const answer = await exchange(port ?? 0, `CONNECT ${destination} HTTP/1.1\r\n\r\n`);

      expect(answer.endsWith(`Refused by the machine: ${rule}`)).toBe(true);
      expect(permissions.asked()).toEqual([]);
      await egress.close('run-1');
    },
  );

  test.each([
    ['a code host by its address, a destination of the Policy though', '140.82.121.5'],
    ['a name of the Policy resolving to a code host', 'fronted.test'],
    ['a name of the Policy resolving where a name never reached does', 'alias.test'],
  ])(
    'Given a CONNECT to %s, when it is asked, then it is refused 403 as a host never reached, nothing is connected and nobody is asked',
    async (_case, host) => {
      const { port } = await open({
        asks: true,
        holdMs: 1_000,
        ask: () => Promise.reject(new Error('a host never reached is asked of nobody')),
      });

      const answer = await exchange(port ?? 0, `CONNECT ${host}:443 HTTP/1.1\r\n\r\n`);

      expect(answer).toMatch(/^HTTP\/1\.1 403 Forbidden\r\n/);
      expect(answer.endsWith('Refused by the machine: a session never reaches this host')).toBe(
        true,
      );
      expect(upstream.connected).toEqual([]);
      expect((await egress.close('run-1')).destinations).toEqual([
        expect.objectContaining({ host, port: 443, refused: 'unreachable_host' }),
      ]);
    },
  );

  test('Given a proxy opening, when it opens, then it resolves its names never reached, never a pattern', async () => {
    await open();

    expect(upstream.resolvedWhenOpened).toEqual(['bitbucket.org', 'git.acme.test']);
    expect(upstream.looked).toEqual([]);
    await egress.close('run-1');
  });

  test('Given a registry at an address a code host shares, when a session connects to it on 443, then the tunnel opens', async () => {
    const { port } = await open();

    const answer = await exchange(port ?? 0, 'CONNECT codeload.github.com:443 HTTP/1.1\r\n\r\nA');

    expect(answer).toBe('HTTP/1.1 200 Connection Established\r\n\r\necho:A');
    expect(upstream.connected).toEqual(['140.82.121.10:443']);
    await egress.close('run-1');
  });

  test('Given a tunnel whose TLS asks for a code host, when its ClientHello arrives, then the tunnel is closed before any byte reaches the host, and the refusal told once', async () => {
    const { port } = await open();
    const hello = await clientHelloOf('api.github.com');

    const answer = await exchange(
      port ?? 0,
      Buffer.concat([Buffer.from('CONNECT codeload.github.com:443 HTTP/1.1\r\n\r\n'), hello]),
    );

    expect(answer).toBe('HTTP/1.1 200 Connection Established\r\n\r\n');
    expect(received).toEqual([]);
    expect(told).toEqual([
      'Refused by the machine: codeload.github.com:443 — its TLS asked for another host than the one the tunnel was opened to, or could not be read: a tunnel reaches only its own host',
    ]);
    expect((await egress.close('run-1')).destinations).toEqual([
      expect.objectContaining({ host: 'codeload.github.com', refused: 'unreachable_host' }),
    ]);
  });

  test('Given a tunnel whose TLS asks for its own host, when its ClientHello arrives in pieces, then the host receives it whole', async () => {
    const { port } = await open();
    const hello = await clientHelloOf('registry.test');
    const socket = connect({ host: '127.0.0.1', port: port ?? 0 });
    let answer = '';
    socket.on('data', (chunk) => {
      answer = answer.concat(chunk.toString('latin1'));
    });
    const closed = new Promise((resolve) => socket.on('close', resolve));

    socket.write('CONNECT registry.test:443 HTTP/1.1\r\n\r\n');
    await until(() => answer.startsWith('HTTP/1.1 200'));
    socket.write(hello.subarray(0, 10));
    socket.write(hello.subarray(10));
    await closed;

    expect(received).toEqual([hello.toString('latin1')]);
    expect(told).toEqual([]);
    await egress.close('run-1');
  });
});
