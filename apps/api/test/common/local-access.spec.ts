import { describe, expect, test } from 'vitest';
import type { RequestFacts } from '../../src/common/common.interface';
import { TEST_EDGE_CONFIG } from './test-config';
import { localAccessPolicy, refusalOf } from '../../src/common/local-access';

// The local access policy, built and checked rule by rule: the hosts and origins it admits in
// development, behind a proxy (D93), online (D106) and on a person's machine (D184), and what
// refusalOf answers for the request target, the dashboard, a page of another site, the agents, the
// Runner, a super admin on the platform API (D114) and Tillerly Desktop's main process (D175).

// A token a pairing gave a Runner: whose it is, RunnerTokenGuard reads from the database.
const RUNNER_TOKEN = 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O';

const policy = localAccessPolicy({
  apiPort: 4100,
  dashboardDevPorts: [5173],
  dashboardOrigins: TEST_EDGE_CONFIG.dashboardOrigins,
  signInCookie: TEST_EDGE_CONFIG.signInCookie.name,
});

// What the dashboard sends through Vite in development: the browser's Host and Origin.
// A request whose target is its path, unless a case gives another.
type RequestInput = Omit<RequestFacts, 'target'> & Partial<Pick<RequestFacts, 'target'>>;
const requestOf = (facts: RequestInput): RequestFacts => ({ target: facts.path, ...facts });

const fromDashboard = (facts: Partial<RequestFacts>): RequestFacts =>
  requestOf({
    method: 'GET',
    path: '/api/overview',
    host: 'localhost:5173',
    fetchSite: 'same-origin',
    ...facts,
  });

const codeOf = (facts: RequestInput): string | null =>
  refusalOf(policy, requestOf(facts))?.code ?? null;

describe('localAccessPolicy', () => {
  test("Given the API and Vite ports, when built, then both loopback names of both ports are allowed hosts, and only the dashboard's are origins: the API serves no page (D106)", () => {
    expect([...policy.hosts]).toEqual([
      '127.0.0.1:4100',
      'localhost:4100',
      '127.0.0.1:5173',
      'localhost:5173',
    ]);
    expect([...policy.origins]).toEqual(['http://127.0.0.1:5173', 'http://localhost:5173']);
  });
});

describe('localAccessPolicy behind a proxy (D93)', () => {
  const online = localAccessPolicy({
    apiPort: 4100,
    dashboardDevPorts: [5173],
    dashboardOrigins: ['https://tillerly.acme.example'],
    signInCookie: TEST_EDGE_CONFIG.signInCookie.name,
  });
  const viaProxy = (facts: Partial<RequestFacts>): RequestFacts =>
    requestOf({
      method: 'POST',
      path: '/api/settings',
      host: 'tillerly.acme.example',
      origin: 'https://tillerly.acme.example',
      contentType: 'application/json',
      fetchSite: 'same-origin',
      ...facts,
    });

  test("Given the public URL, when the policy is built, then its host joins the hosts and its origin the origins, beside this machine's", () => {
    expect(online.hosts.has('tillerly.acme.example')).toBe(true);
    expect(online.hosts.has('127.0.0.1:4100')).toBe(true);
    expect(online.origins.has('https://tillerly.acme.example')).toBe(true);
  });

  test("Given a super admin's call through the proxy, with the platform's token, when checked, then it is refused: the platform API answers on the server only (D114)", () => {
    const platform = viaProxy({
      path: '/api/platform/organizations',
      origin: undefined,
      fetchSite: undefined,
      authorization: 'Bearer some-token',
      forwardedFor: '203.0.113.7',
    });

    expect(online.localHosts.has('tillerly.acme.example')).toBe(false);
    expect(refusalOf(online, platform)?.code).toBe('PLATFORM_LOCAL_ONLY');
    expect(refusalOf(online, { ...platform, host: '127.0.0.1:4100' })?.code).toBe(
      'PLATFORM_LOCAL_ONLY',
    );
    expect(
      refusalOf(online, { ...platform, host: '127.0.0.1:4100', forwardedFor: undefined }),
    ).toBeNull();
  });

  test('Given a super admin signed in on the dashboard through the proxy, with no bearer, when they call the platform API, then it passes: their sign-in, the guard reads (D116)', () => {
    expect(
      refusalOf(
        online,
        viaProxy({ path: '/api/platform/organizations', forwardedFor: '203.0.113.7' }),
      ),
    ).toBeNull();
  });

  test("Given a write of the dashboard through the proxy, which keeps the browser's Host, when checked, then it passes", () => {
    expect(refusalOf(online, viaProxy({}))).toBeNull();
  });

  test('Given a write from a page of another site through the proxy, when checked, then it is refused', () => {
    expect(
      refusalOf(online, viaProxy({ origin: 'https://evil.example', fetchSite: 'cross-site' }))
        ?.code,
    ).toBe('CROSS_SITE_REQUEST');
    expect(
      refusalOf(online, viaProxy({ origin: 'https://evil.example', fetchSite: undefined }))?.code,
    ).toBe('ORIGIN_NOT_ALLOWED');
  });

  test('Given another host name, as DNS rebinding sends, when checked, then it is refused', () => {
    expect(refusalOf(online, viaProxy({ host: 'evil.example' }))?.code).toBe('HOST_NOT_ALLOWED');
  });
});

describe('localAccessPolicy outside development (D106)', () => {
  const production = localAccessPolicy({
    apiPort: 4100,
    dashboardDevPorts: [],
    dashboardOrigins: ['https://tillerly.acme.example'],
    signInCookie: TEST_EDGE_CONFIG.signInCookie.name,
  });

  test("Given no Vite's port, as online, when the policy is built, then the public URL is the only origin, and Vite's hosts are none", () => {
    expect([...production.origins]).toEqual(['https://tillerly.acme.example']);
    expect([...production.hosts]).toEqual([
      '127.0.0.1:4100',
      'localhost:4100',
      'tillerly.acme.example',
    ]);
  });

  test("Given a write from a page on Vite's port online, where nothing of the service's is served, when checked, then it is refused", () => {
    expect(
      refusalOf(
        production,
        requestOf({
          method: 'POST',
          path: '/api/settings',
          host: '127.0.0.1:4100',
          origin: 'http://localhost:5173',
          contentType: 'application/json',
        }),
      )?.code,
    ).toBe('ORIGIN_NOT_ALLOWED');
  });
});

describe("localAccessPolicy on a person's machine (D184)", () => {
  const onTheMachine = localAccessPolicy({
    apiPort: 43517,
    dashboardDevPorts: [],
    dashboardOrigins: [],
    signInCookie: TEST_EDGE_CONFIG.signInCookie.name,
  });

  // A write to the API's own port on the machine, with the Origin and the client given.
  const writeFrom = ({ origin, client }: Pick<RequestFacts, 'origin' | 'client'>): string | null =>
    refusalOf(
      onTheMachine,
      requestOf({
        method: 'POST',
        path: '/api/settings',
        host: '127.0.0.1:43517',
        contentType: 'application/json',
        origin,
        client,
      }),
    )?.code ?? null;

  test("Given no dashboard's origin, when the policy is built, then no origin is admitted — none, not even 'null' —, and only the API's own port is a host", () => {
    expect(Array.from(onTheMachine.origins)).toEqual([]);
    expect(Array.from(onTheMachine.hosts)).toEqual(['127.0.0.1:43517', 'localhost:43517']);
  });

  test("Given a write from any page — a site's, the Vite of whoever works on Tillerly, a sandboxed frame's 'null' —, when checked, then it is refused ORIGIN_NOT_ALLOWED; Tillerly Desktop's main process, which sends no Origin, is admitted", () => {
    expect(
      ['https://evil.example', 'http://localhost:5173', 'null', undefined].map((origin) =>
        writeFrom({ origin, client: undefined }),
      ),
    ).toEqual([
      'ORIGIN_NOT_ALLOWED',
      'ORIGIN_NOT_ALLOWED',
      'ORIGIN_NOT_ALLOWED',
      'ORIGIN_NOT_ALLOWED',
    ]);
    expect(writeFrom({ origin: undefined, client: 'desktop/1.4.0' })).toBeNull();
  });
});

describe('refusalOf: the request target', () => {
  test('Given a request line naming a whole URL, which Express would route by its path while the rules read the URL, when checked, then it is refused before any other rule', () => {
    expect(
      codeOf({
        method: 'POST',
        path: 'http://127.0.0.1:4100/api/runner/runs/r1/result',
        host: '127.0.0.1:4100',
        contentType: 'text/plain',
      }),
    ).toBe('PATH_TARGET_REQUIRED');
  });

  test.each([
    ['a fragment', '/api\\platform\\organizations#x'],
    ['a fragment in its query', '/api\\platform\\organizations?a#b'],
    ['a space', '/api/runs /x'],
    ['a tab', '/api/runs\t'],
    ['a no-break space', '/api/runs\u00a0'],
  ])(
    'Given a target holding %s, which Express re-reads into another path than the rules read, when checked, then it is refused before any other rule',
    (_case, target) => {
      expect(
        codeOf({
          method: 'GET',
          target,
          path: target.split('?')[0] ?? '/',
          host: '127.0.0.1:4100',
          authorization: 'Bearer some-token',
        }),
      ).toBe('PATH_TARGET_REQUIRED');
    },
  );

  test('Given a plain path with a backslash, which Express routes as it is, when checked, then the target rule lets it through', () => {
    expect(codeOf(fromDashboard({ path: '/api\\overview' }))).toBeNull();
  });
});

describe('refusalOf: the dashboard', () => {
  test('Given a read through Vite, when checked, then it passes', () => {
    expect(codeOf(fromDashboard({}))).toBeNull();
  });

  test('Given a JSON write through Vite, when checked, then it passes', () => {
    const write = fromDashboard({
      method: 'POST',
      origin: 'http://localhost:5173',
      contentType: 'application/json',
    });

    expect(codeOf(write)).toBeNull();
    expect(codeOf({ ...write, contentType: 'application/json; charset=utf-8' })).toBeNull();
  });

  test("Given a write from a page of the API's own port, which serves no page (D106), when checked, then it is refused", () => {
    expect(
      codeOf({
        method: 'PATCH',
        path: '/api/settings',
        host: '127.0.0.1:4100',
        origin: 'http://127.0.0.1:4100',
        contentType: 'application/json',
        fetchSite: 'same-origin',
      }),
    ).toBe('ORIGIN_NOT_ALLOWED');
  });

  test('Given a DELETE, which carries no body, when checked, then no content type is required', () => {
    expect(
      codeOf(
        fromDashboard({ method: 'DELETE', path: '/api/plans/p1', origin: 'http://localhost:5173' }),
      ),
    ).toBeNull();
  });

  test('Given the Host in capitals, when checked, then it still matches', () => {
    expect(codeOf(fromDashboard({ host: 'LOCALHOST:5173' }))).toBeNull();
  });
});

describe('refusalOf: a page on another site', () => {
  test('Given a form posted from another site, when checked, then it is refused for its site', () => {
    const form = fromDashboard({
      method: 'POST',
      path: '/api/runs',
      host: '127.0.0.1:4100',
      origin: 'https://attacker.example',
      contentType: 'application/x-www-form-urlencoded',
      fetchSite: 'cross-site',
    });

    expect(codeOf(form)).toBe('CROSS_SITE_REQUEST');
  });

  test('Given a write from a browser that sends no fetch metadata, when checked, then its Origin refuses it', () => {
    expect(
      codeOf(
        fromDashboard({
          method: 'POST',
          path: '/api/projects/scan',
          host: '127.0.0.1:4100',
          origin: 'https://attacker.example',
          contentType: 'application/json',
          fetchSite: undefined,
        }),
      ),
    ).toBe('ORIGIN_NOT_ALLOWED');
  });

  test('Given a write with no Origin, when checked, then it is refused', () => {
    expect(
      codeOf(
        fromDashboard({
          method: 'POST',
          path: '/api/runs/r1/cancel',
          host: '127.0.0.1:4100',
          fetchSite: undefined,
          contentType: 'application/json',
        }),
      ),
    ).toBe('ORIGIN_NOT_ALLOWED');
  });

  test('Given a write from the right Origin with a text/plain body, when checked, then a JSON body is required', () => {
    expect(
      codeOf(
        fromDashboard({
          method: 'POST',
          origin: 'http://localhost:5173',
          contentType: 'text/plain',
        }),
      ),
    ).toBe('JSON_REQUIRED');
    expect(codeOf(fromDashboard({ method: 'PUT', origin: 'http://localhost:5173' }))).toBe(
      'JSON_REQUIRED',
    );
  });

  test('Given a cross-site GET of the API, as an <img> sends, when checked, then it is refused', () => {
    expect(
      codeOf(
        fromDashboard({
          path: '/api/harnesses/h1/usage',
          host: '127.0.0.1:4100',
          fetchSite: 'cross-site',
        }),
      ),
    ).toBe('CROSS_SITE_REQUEST');
    expect(codeOf(fromDashboard({ fetchSite: 'same-site' }))).toBe('CROSS_SITE_REQUEST');
  });

  test('Given DNS rebinding, a host name of the attacker resolved to 127.0.0.1, when checked, then every path is refused', () => {
    const rebound = { host: 'attacker.example:4100', fetchSite: 'same-origin' };

    expect(codeOf(fromDashboard({ ...rebound, path: '/api/connectors' }))).toBe('HOST_NOT_ALLOWED');
    expect(codeOf(fromDashboard({ ...rebound, path: '/' }))).toBe('HOST_NOT_ALLOWED');
    expect(
      codeOf(
        fromDashboard({
          ...rebound,
          path: '/mcp',
          method: 'POST',
          contentType: 'application/json',
        }),
      ),
    ).toBe('HOST_NOT_ALLOWED');
  });

  test('Given the API path in capitals, which Express routes to the same controllers, when checked, then every rule still applies', () => {
    const crossSite = { host: '127.0.0.1:4100', fetchSite: 'cross-site' };

    expect(codeOf(fromDashboard({ ...crossSite, path: '/API/runs' }))).toBe('CROSS_SITE_REQUEST');
    expect(codeOf(fromDashboard({ ...crossSite, path: '/Mcp' }))).toBe('CROSS_SITE_REQUEST');
    expect(
      codeOf(
        fromDashboard({
          method: 'POST',
          path: '/Api/runs/r1/cancel',
          host: '127.0.0.1:4100',
          origin: 'https://attacker.example',
          fetchSite: undefined,
        }),
      ),
    ).toBe('ORIGIN_NOT_ALLOWED');
    expect(
      codeOf({
        method: 'POST',
        path: '/MCP',
        host: '127.0.0.1:4100',
        contentType: 'text/plain',
        authorization: `Bearer ${RUNNER_TOKEN}`,
      }),
    ).toBe('JSON_REQUIRED');
    expect(codeOf({ method: 'POST', path: '/MCP', host: '127.0.0.1:4100' })).toBe(
      'RUNNER_TOKEN_REQUIRED',
    );
  });

  test('Given a write on a path that is not the API, when checked, then its Origin still refuses it', () => {
    expect(
      codeOf(
        fromDashboard({
          method: 'POST',
          path: '/%61pi/projects/scan',
          host: '127.0.0.1:4100',
          origin: 'https://attacker.example',
          contentType: 'text/plain',
          fetchSite: undefined,
        }),
      ),
    ).toBe('ORIGIN_NOT_ALLOWED');
  });

  test('Given a request with no Host, when checked, then it is refused', () => {
    expect(codeOf(fromDashboard({ host: undefined }))).toBe('HOST_NOT_ALLOWED');
  });
});

describe('refusalOf: the agents, and a path that is not the API', () => {
  test("Given an agent's MCP call relayed by its Runner, with no Origin and no fetch metadata, when checked, then it passes: whose run token it is, the controller reads (D94)", () => {
    expect(
      codeOf({
        method: 'POST',
        path: '/mcp',
        host: '127.0.0.1:4100',
        contentType: 'application/json',
        authorization: `Bearer ${RUNNER_TOKEN}`,
      }),
    ).toBeNull();
  });

  test("Given an MCP call without a Runner's token — a session's command calling /mcp itself —, when checked, then it is refused: only a Runner reaches /mcp (D94)", () => {
    expect(
      codeOf({
        method: 'POST',
        path: '/mcp',
        host: '127.0.0.1:4100',
        contentType: 'application/json',
      }),
    ).toBe('RUNNER_TOKEN_REQUIRED');
  });

  test('Given an MCP call that is not JSON, when checked, then it is refused', () => {
    expect(
      codeOf({
        method: 'POST',
        path: '/mcp',
        host: '127.0.0.1:4100',
        contentType: 'text/plain',
        authorization: `Bearer ${RUNNER_TOKEN}`,
      }),
    ).toBe('JSON_REQUIRED');
  });

  test('Given an MCP call a page on another site makes the browser send, when checked, then it is refused', () => {
    expect(
      codeOf({
        method: 'POST',
        path: '/mcp',
        host: '127.0.0.1:4100',
        contentType: 'text/plain',
        fetchSite: 'cross-site',
      }),
    ).toBe('CROSS_SITE_REQUEST');
  });

  test('Given a read of a path that is not the API, from another site, when checked, then the policy lets it through: it reaches no route (the API serves no page, D106) and answers 404', () => {
    expect(
      codeOf({ method: 'GET', path: '/plans/p1', host: 'localhost:4100', fetchSite: 'cross-site' }),
    ).toBeNull();
  });
});

describe('refusalOf: the Runner', () => {
  // What a Runner sends: no Origin, no fetch metadata, its token.
  const fromRunner = (facts: Partial<RequestFacts>): RequestFacts =>
    requestOf({
      method: 'POST',
      path: '/api/runner/hello',
      host: '127.0.0.1:4100',
      contentType: 'application/json',
      authorization: `Bearer ${RUNNER_TOKEN}`,
      ...facts,
    });

  test('Given a Runner with a token, when it opens its stream and reports, then it passes without an Origin: which Runner it is, the guard reads', () => {
    expect(
      codeOf(fromRunner({ method: 'GET', path: '/api/runner/events', contentType: undefined })),
    ).toBeNull();
    expect(codeOf(fromRunner({ path: '/api/runner/runs/r1/logs' }))).toBeNull();
    expect(codeOf(fromRunner({ path: '/API/Runner/hello' }))).toBeNull();
  });

  test.each([
    ['no token', undefined],
    ['an empty one', 'Bearer '],
    ['the token without its scheme', RUNNER_TOKEN],
  ])('Given %s, when /api/runner is called, then it is refused', (_, authorization) => {
    expect(codeOf(fromRunner({ authorization }))).toBe('RUNNER_TOKEN_REQUIRED');
    expect(codeOf(fromRunner({ method: 'GET', path: '/api/runner/events', authorization }))).toBe(
      'RUNNER_TOKEN_REQUIRED',
    );
  });

  test('Given a Runner with no token yet, when it asks to be paired or whether it was approved, then it passes: its member approves it on the dashboard, and only the pairing is open without a token', () => {
    const pairing = fromRunner({ path: '/api/runner/pairings', authorization: undefined });

    expect(codeOf(pairing)).toBeNull();
    expect(codeOf({ ...pairing, path: '/api/runner/pairings/claim' })).toBeNull();
    expect(codeOf({ ...pairing, path: '/API/Runner/Pairings' })).toBeNull();
    expect(codeOf({ ...pairing, path: '/api/runner/pairingsx' })).toBe('RUNNER_TOKEN_REQUIRED');
    expect(codeOf({ ...pairing, path: '/api/runner/pair' })).toBe('RUNNER_TOKEN_REQUIRED');
    expect(codeOf({ ...pairing, path: '/api/runner/events' })).toBe('RUNNER_TOKEN_REQUIRED');
    expect(codeOf({ ...pairing, contentType: 'text/plain' })).toBe('JSON_REQUIRED');
    expect(codeOf({ ...pairing, fetchSite: 'cross-site' })).toBe('CROSS_SITE_REQUEST');
  });

  test('Given the dashboard, when it calls /api/runner, then it is refused: only a Runner reaches it', () => {
    expect(codeOf(fromDashboard({ path: '/api/runner/configuration' }))).toBe(
      'RUNNER_TOKEN_REQUIRED',
    );
  });

  test("Given the Runner's token on any other path, when a write arrives without the dashboard's Origin, then it is still refused", () => {
    expect(codeOf(fromRunner({ path: '/api/runs/r1/cancel' }))).toBe('ORIGIN_NOT_ALLOWED');
    expect(codeOf(fromRunner({ path: '/api/runnerx' }))).toBe('ORIGIN_NOT_ALLOWED');
  });

  test('Given a page on another site, when it makes the browser call /api/runner, then it is refused', () => {
    expect(codeOf(fromRunner({ fetchSite: 'cross-site' }))).toBe('CROSS_SITE_REQUEST');
    expect(codeOf(fromRunner({ host: 'attacker.example:4100' }))).toBe('HOST_NOT_ALLOWED');
  });

  test('Given the Runner with a body that is not JSON, when checked, then it is refused', () => {
    expect(codeOf(fromRunner({ contentType: 'text/plain' }))).toBe('JSON_REQUIRED');
  });
});

describe('refusalOf: a super admin, on the platform API (D114)', () => {
  // What curl or Postman sends: no Origin, no fetch metadata, the platform's token.
  const fromSuperAdmin = (facts: Partial<RequestFacts>): RequestFacts =>
    requestOf({
      method: 'POST',
      path: '/api/platform/organizations',
      host: '127.0.0.1:4100',
      contentType: 'application/json',
      authorization: `Bearer ${RUNNER_TOKEN}`,
      ...facts,
    });

  test("Given a bearer, when the platform API is called, then it passes without an Origin: whether the token is the platform's, the guard reads", () => {
    expect(codeOf(fromSuperAdmin({}))).toBeNull();
    expect(
      codeOf(
        fromSuperAdmin({
          method: 'GET',
          contentType: undefined,
          path: '/api/platform/organizations/o1',
        }),
      ),
    ).toBeNull();
    expect(
      codeOf(
        fromSuperAdmin({
          method: 'DELETE',
          contentType: undefined,
          path: '/API/Platform/organizations/o1/invitations/i1',
        }),
      ),
    ).toBeNull();
  });

  test.each([
    ['no token', undefined],
    ['an empty one', 'Bearer '],
    ['the token without its scheme', RUNNER_TOKEN],
  ])('Given %s, when /api/platform is called, then it is refused', (_, authorization) => {
    expect(codeOf(fromSuperAdmin({ authorization }))).toBe('PLATFORM_TOKEN_REQUIRED');
    expect(codeOf(fromSuperAdmin({ method: 'GET', contentType: undefined, authorization }))).toBe(
      'PLATFORM_TOKEN_REQUIRED',
    );
  });

  test("Given the dashboard through Vite, with no bearer, when it calls /api/platform, then it passes as any dashboard's call: a super admin's sign-in, the guard reads (D116)", () => {
    expect(codeOf(fromDashboard({ path: '/api/platform/organizations' }))).toBeNull();
    expect(
      codeOf(
        fromDashboard({
          method: 'POST',
          path: '/api/platform/organizations',
          origin: 'http://localhost:5173',
          contentType: 'application/json',
        }),
      ),
    ).toBeNull();
  });

  test("Given the dashboard through Vite, when it writes to /api/platform without its Origin, or sends a bearer, then it is refused: a write is the dashboard's, and the platform's token answers on the server only", () => {
    expect(
      codeOf(
        fromDashboard({
          method: 'POST',
          path: '/api/platform/organizations',
          contentType: 'application/json',
        }),
      ),
    ).toBe('ORIGIN_NOT_ALLOWED');
    expect(
      codeOf(
        fromDashboard({
          path: '/api/platform/organizations',
          authorization: `Bearer ${RUNNER_TOKEN}`,
        }),
      ),
    ).toBe('PLATFORM_LOCAL_ONLY');
  });

  test("Given the API's own port as localhost, when a super admin calls the platform API, then it passes", () => {
    expect(codeOf(fromSuperAdmin({ host: 'localhost:4100' }))).toBeNull();
    expect(codeOf(fromSuperAdmin({ host: 'LOCALHOST:4100' }))).toBeNull();
  });

  test("Given the platform's token on another port of this machine or forwarded by a proxy, when the platform API is called, then it is refused PLATFORM_LOCAL_ONLY", () => {
    expect(codeOf(fromSuperAdmin({ host: '127.0.0.1:5173' }))).toBe('PLATFORM_LOCAL_ONLY');
    expect(codeOf(fromSuperAdmin({ forwardedFor: '203.0.113.7' }))).toBe('PLATFORM_LOCAL_ONLY');
    expect(codeOf(fromSuperAdmin({ forwardedFor: '' }))).toBe('PLATFORM_LOCAL_ONLY');
  });

  test("Given the platform's token on any other path, when a write arrives without the dashboard's Origin, then it is still refused", () => {
    expect(codeOf(fromSuperAdmin({ path: '/api/invitations' }))).toBe('ORIGIN_NOT_ALLOWED');
    expect(codeOf(fromSuperAdmin({ path: '/api/platformx' }))).toBe('ORIGIN_NOT_ALLOWED');
  });

  test('Given a page on another site, when it makes the browser call /api/platform, then it is refused', () => {
    expect(codeOf(fromSuperAdmin({ fetchSite: 'cross-site' }))).toBe('CROSS_SITE_REQUEST');
    expect(codeOf(fromSuperAdmin({ host: 'attacker.example:4100' }))).toBe('HOST_NOT_ALLOWED');
  });

  test('Given a super admin with a body that is not JSON, when checked, then it is refused', () => {
    expect(codeOf(fromSuperAdmin({ contentType: 'text/plain' }))).toBe('JSON_REQUIRED');
  });
});

describe("refusalOf: Tillerly Desktop's main process (D175)", () => {
  const SIGN_IN_TOKEN = 'q9Wd3Xe7Rt1Yu5Io8Pa2Sd4Fg6Hj0Kl3Zx7Cv1Bn5M';
  const SIGN_IN_COOKIE = `${TEST_EDGE_CONFIG.signInCookie.name}=${SIGN_IN_TOKEN}`;

  // What the main process sends: no Origin, no fetch metadata — it is no browser —, its
  // Tillerly-Client, and the desktop sign-in's bearer once it has one.
  const fromDesktop = (path: string, authorization: string | undefined): RequestFacts => ({
    method: 'POST',
    target: path,
    path,
    host: '127.0.0.1:4100',
    contentType: 'application/json',
    client: 'desktop/1.4.0',
    authorization,
  });

  test('Given the main process, when it begins a sign-in and then writes with its bearer, then it passes without an Origin: whose sign-in it is, the identity reads', () => {
    expect(codeOf(fromDesktop('/api/sign-in', undefined))).toBeNull();
    expect(codeOf(fromDesktop('/api/plans', `Bearer ${SIGN_IN_TOKEN}`))).toBeNull();
  });

  test("Given Electron's net.fetch, which says Sec-Fetch-Site: none, when the main process writes, then it passes: none is no other site", () => {
    expect(
      codeOf({
        method: 'PUT',
        path: '/api/runners/mine',
        host: '127.0.0.1:4100',
        contentType: 'application/json',
        client: 'desktop/1.4.0',
        fetchSite: 'none',
        authorization: `Bearer ${SIGN_IN_TOKEN}`,
      }),
    ).toBeNull();
  });

  test('Given a write without Tillerly-Client and without the dashboard Origin, when checked, then it is still refused ORIGIN_NOT_ALLOWED', () => {
    expect(
      codeOf({
        method: 'POST',
        path: '/api/plans',
        host: '127.0.0.1:4100',
        contentType: 'application/json',
        authorization: `Bearer ${SIGN_IN_TOKEN}`,
      }),
    ).toBe('ORIGIN_NOT_ALLOWED');
  });

  test("Given Tillerly-Client on a request a page on another site makes the browser send, when checked, then it is refused CROSS_SITE_REQUEST: the header opens the Origin's rule only", () => {
    expect(
      codeOf({
        method: 'POST',
        path: '/api/plans',
        host: '127.0.0.1:4100',
        contentType: 'application/json',
        client: 'desktop/1.4.0',
        fetchSite: 'cross-site',
      }),
    ).toBe('CROSS_SITE_REQUEST');
  });

  test("Given the sign-in's cookie and a bearer on one request, when checked, then it is refused ONE_IDENTITY_PER_REQUEST, on the dashboard's routes, the Runner's and /mcp alike", () => {
    expect(
      codeOf({
        method: 'GET',
        path: '/api/plans',
        host: 'localhost:5173',
        fetchSite: 'same-origin',
        authorization: `Bearer ${SIGN_IN_TOKEN}`,
        cookie: `theme=dark; ${SIGN_IN_COOKIE}`,
      }),
    ).toBe('ONE_IDENTITY_PER_REQUEST');
    expect(
      codeOf({
        method: 'GET',
        path: '/api/runner/events',
        host: '127.0.0.1:4100',
        authorization: `Bearer ${RUNNER_TOKEN}`,
        cookie: SIGN_IN_COOKIE,
      }),
    ).toBe('ONE_IDENTITY_PER_REQUEST');
    expect(
      codeOf({
        method: 'POST',
        path: '/mcp',
        host: '127.0.0.1:4100',
        contentType: 'application/json',
        authorization: `Bearer ${RUNNER_TOKEN}`,
        cookie: SIGN_IN_COOKIE,
      }),
    ).toBe('ONE_IDENTITY_PER_REQUEST');
  });

  test("Given a bearer beside other cookies, or the sign-in's cookie alone, when checked, then neither is refused for its identity", () => {
    expect(
      codeOf({
        method: 'GET',
        path: '/api/plans',
        host: '127.0.0.1:4100',
        authorization: `Bearer ${SIGN_IN_TOKEN}`,
        cookie: 'theme=dark; xtillerly_sign_in=other',
      }),
    ).toBeNull();
    expect(
      codeOf({
        method: 'GET',
        path: '/api/plans',
        host: 'localhost:5173',
        fetchSite: 'same-origin',
        cookie: SIGN_IN_COOKIE,
      }),
    ).toBeNull();
  });
});
