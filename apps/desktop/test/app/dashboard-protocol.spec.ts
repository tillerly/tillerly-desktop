import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { JsonFileService } from '../../src/common/json-file.service';
import { BearerUtils } from '../../src/common/utils/bearer.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { PathContainmentUtils } from '../../src/common/utils/path-containment.utils';
import type { RunnerConfig } from '../../src/config/config.interface';
import { AppSettingsService } from '../../src/app/app-settings.service';
import { BundleDashboardSource } from '../../src/app/dashboard/bundle-dashboard-source.adapter';
import { ControlPlaneForwarder } from '../../src/app/dashboard/control-plane-forwarder.service';
import { DashboardProtocolService } from '../../src/app/dashboard/dashboard-protocol.service';
import { ViteDashboardSource } from '../../src/app/dashboard/vite-dashboard-source.adapter';
import { ContentPolicyUtils } from '../../src/app/dashboard/utils/content-policy.utils';
import { DashboardFilesUtils } from '../../src/app/dashboard/utils/dashboard-files.utils';
import { ForwardedHeadersUtils } from '../../src/app/dashboard/utils/forwarded-headers.utils';
import { SignInEventsUtils } from '../../src/app/dashboard/utils/sign-in-events.utils';
import type { AppOptions } from '../../src/app/runner-app.types';
import { SignInTokenService } from '../../src/app/sign-in/sign-in-token.service';
import { DesktopInMemory, KeychainInMemory, NetworkInMemory } from './app-fakes';

// tillerly-app://dashboard/ (D180): /api forwarded to the control plane with the desktop's
// headers, the sign-in's token kept by the main process and never given to the page; every other path
// a file of the dashboard's bundle, else its index.html, with its Content Security Policy.
const CONTROL_PLANE = 'https://tillerly.acme.example';
const VERSION = '0.6.0';
const TOKEN = 'desktop-sign-in-token-of-bea';
const ORIGIN = 'tillerly-app://dashboard';
const INDEX = '<!doctype html><title>Tillerly</title>';

let dataDir: string;
let bundle: string;
let network: NetworkInMemory;
let tokens: SignInTokenService;
let desktop: DesktopInMemory;
let protocol: DashboardProtocolService;

const optionsWith = (dashboardServer: string | null): AppOptions => ({
  url: CONTROL_PLANE,
  login: false,
  packaged: false,
  node: '/usr/bin/node',
  bundleDir: '/opt/tillerly/bundle',
  testRunner: null,
  updateFeed: null,
  repairAfterMs: null,
  translated: false,
  dashboardServer,
  link: null,
});

const protocolWith = (dashboardServer: string | null): DashboardProtocolService => {
  const optional = new OptionalUtils();
  const config = { dataDir, version: VERSION } as RunnerConfig;
  const options = optionsWith(dashboardServer);
  const settings = new AppSettingsService(
    new JsonFileService(),
    options,
    config,
    join(dataDir, 'release.json'),
  );
  settings.onModuleInit();
  const headers = new ForwardedHeadersUtils(new BearerUtils(), optional);
  const forwarder = new ControlPlaneForwarder(
    network,
    tokens,
    settings,
    headers,
    new SignInEventsUtils(),
    config,
  );
  const files = new DashboardFilesUtils(new PathContainmentUtils());
  const source =
    dashboardServer === null
      ? new BundleDashboardSource(files, bundle)
      : new ViteDashboardSource(network, options);
  return new DashboardProtocolService(
    desktop,
    forwarder,
    source,
    new ContentPolicyUtils(optional),
    headers,
    new ErrorUtils(),
    options,
  );
};

// A request of the page, with what a page could add of its own.
const pageAsks = (path: string, method = 'GET', body: string | null = null): Request =>
  new Request(`${ORIGIN}${path}`, {
    method,
    body,
    headers: {
      'content-type': 'application/json',
      cookie: 'tillerly_sign_in=stolen',
      authorization: 'Bearer of-the-page',
      origin: ORIGIN,
      'tillerly-client': 'desktop/forged',
    },
  });

const answered = (status: number, headers: Record<string, string> = {}, body = '{}'): Response =>
  new Response(status === 204 ? null : body, { status, headers });

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'tl-dashboard-'));
  bundle = join(dataDir, 'dashboard');
  await mkdir(join(bundle, 'assets'), { recursive: true });
  await writeFile(join(bundle, 'index.html'), INDEX);
  await writeFile(join(bundle, 'assets', 'main.js'), 'console.log(1)');
  await writeFile(join(dataDir, 'secret.txt'), 'not the dashboard’s');
  network = new NetworkInMemory();
  tokens = new SignInTokenService(new KeychainInMemory(), new JsonFileService(), {
    dataDir,
  } as RunnerConfig);
  await tokens.onModuleInit();
  desktop = new DesktopInMemory();
  protocol = protocolWith(null);
  protocol.onApplicationBootstrap();
});

afterEach(async () => {
  await rm(dataDir, { recursive: true, force: true });
});

describe('/api forwarded to the control plane', () => {
  test('Given a sign-in, when the page posts it, then the control plane is asked with Tillerly-Client and the machine’s name alone — never the page’s cookie, bearer, Origin or forged header —, and the token it answers is kept, never given to the page', async () => {
    network.answering(() =>
      answered(200, {
        'tillerly-sign-in-token': TOKEN,
        'set-cookie': 'tillerly_sign_in=x',
        'content-type': 'application/json',
      }),
    );

    const answer = await desktop.served?.(pageAsks('/api/sign-in', 'POST', '{"email":"bea"}'));

    const sent = network.sent.at(0);
    expect(sent?.url).toBe(`${CONTROL_PLANE}/api/sign-in`);
    expect(sent?.body).toBe('{"email":"bea"}');
    expect(Object.keys(sent?.headers ?? {}).sort()).toEqual([
      'content-type',
      'tillerly-client',
      'tillerly-device-name',
    ]);
    expect(sent?.headers['tillerly-client']).toBe(`desktop/${VERSION}`);
    expect(answer?.status).toBe(200);
    expect(answer?.headers.get('tillerly-sign-in-token')).toBeNull();
    expect(answer?.headers.get('set-cookie')).toBeNull();
    expect(answer?.headers.get('content-type')).toBe('application/json');
    expect(tokens.token()).toBe(TOKEN);
  });

  test('Given a token on a route that begins no sign-in, when it answers, then it is stripped and never kept', async () => {
    network.answering(() => answered(200, { 'tillerly-sign-in-token': 'planted' }));

    const answer = await desktop.served?.(pageAsks('/api/runs'));

    expect(answer?.headers.get('tillerly-sign-in-token')).toBeNull();
    expect(tokens.token()).toBeNull();
  });

  test('Given a sign-in kept, when the page asks a route, then the bearer goes with it and no machine’s name; its query is kept', async () => {
    await tokens.keep({ token: TOKEN, controlPlane: CONTROL_PLANE });
    network.answering(() => answered(200));

    await desktop.served?.(pageAsks('/api/runs?page=2'));

    expect(network.sent.at(0)?.url).toBe(`${CONTROL_PLANE}/api/runs?page=2`);
    expect(network.sent.at(0)?.headers.authorization).toBe(`Bearer ${TOKEN}`);
    expect(network.sent.at(0)?.headers['tillerly-device-name']).toBeUndefined();
  });

  test('Given a sign-in of another control plane still held, when a route is asked, then no bearer goes with it', async () => {
    await tokens.keep({ token: TOKEN, controlPlane: 'https://other.acme.example' });
    network.answering(() => answered(200));

    await desktop.served?.(pageAsks('/api/me/pause'));

    expect(network.sent.at(0)?.url).toBe(`${CONTROL_PLANE}/api/me/pause`);
    expect(network.sent.at(0)?.headers.authorization).toBeUndefined();
  });

  test('Given a sign-in kept, when the control plane answers 401, then the token is forgotten and the page reads the 401 (its NOT_SIGNED_IN takes it to the sign-in)', async () => {
    await tokens.keep({ token: TOKEN, controlPlane: CONTROL_PLANE });
    network.answering(() => answered(401, {}, '{"code":"NOT_SIGNED_IN","message":"x"}'));

    const answer = await desktop.served?.(pageAsks('/api/me'));

    expect(answer?.status).toBe(401);
    expect(await answer?.json()).toEqual({ code: 'NOT_SIGNED_IN', message: 'x' });
    expect(tokens.token()).toBeNull();
  });

  test.each([
    ['a 401', '/api/me', 'GET', 401],
    ['a sign-out', '/api/sign-in', 'DELETE', 204],
  ])(
    'Given %s that answers a request of the sign-in before, when the person signed in again meanwhile, then the new token stays',
    async (_answer, path, method, status) => {
      await tokens.keep({ token: TOKEN, controlPlane: CONTROL_PLANE });
      const next = { token: 'the-sign-in-after', controlPlane: CONTROL_PLANE };
      let kept = Promise.resolve();
      network.answering(() => {
        kept = tokens.keep(next);
        return answered(status);
      });

      await desktop.served?.(pageAsks(path, method));
      // Its file written too, before the folder goes.
      await kept;

      expect(tokens.token()).toBe(next.token);
    },
  );

  test('Given a sign-in of another control plane still held, when this one answers 401 to a request sent with none, then it is forgotten: held, it would count as signed in and nobody would sign in here', async () => {
    await tokens.keep({ token: TOKEN, controlPlane: 'https://other.acme.example' });
    network.answering(() => answered(401));

    await desktop.served?.(pageAsks('/api/me'));

    expect(network.sent.at(0)?.headers.authorization).toBeUndefined();
    expect(tokens.token()).toBeNull();
  });

  test('Given a sign-in kept, when the person signs out, then the token is forgotten once the control plane answered; a sign-out refused keeps it', async () => {
    await tokens.keep({ token: TOKEN, controlPlane: CONTROL_PLANE });
    network.answering(() => answered(500)).answering(() => answered(204));

    await desktop.served?.(pageAsks('/api/sign-in', 'DELETE'));
    expect(tokens.token()).toBe(TOKEN);
    await desktop.served?.(pageAsks('/api/sign-in', 'DELETE'));
    expect(tokens.token()).toBeNull();
  });

  test('Given the page, when it posts to the local sign-in — in any spelling the API’s router takes —, then nobody answers it (404) and the control plane is never asked: the local secret is the main process’s alone', async () => {
    const answers = await Promise.all(
      ['/api/sign-ins/local', '/api/sign-ins/local/', '/api/Sign-Ins/LOCAL//'].map((path) =>
        desktop.served?.(pageAsks(path, 'POST', '{"secret":"guessed"}')),
      ),
    );

    expect(answers.map((answer) => answer?.status)).toEqual([404, 404, 404]);
    expect(network.sent).toEqual([]);
  });

  test('Given the control plane out of reach, when the page asks, then its fetch fails as a network’s would', async () => {
    const answer = await desktop.served?.(pageAsks('/api/me'));

    expect(answer?.type).toBe('error');
  });
});

describe('the dashboard’s files', () => {
  test('Given the bundle, when a file of it is asked, then it is served with its type and the policy that connects to its own origin alone', async () => {
    const answer = await desktop.served?.(pageAsks('/assets/main.js'));

    expect(await answer?.text()).toBe('console.log(1)');
    expect(answer?.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
    expect(answer?.headers.get('content-security-policy')).toContain("connect-src 'self';");
    expect(answer?.headers.get('content-security-policy')).toContain("script-src 'self';");
  });

  test('Given a path of the router, or one that leaves the bundle, when it is asked, then index.html answers', async () => {
    for (const path of ['/work/ha-1', '/', '/../secret.txt', '/%2e%2e/secret.txt', '/assets/']) {
      const answer = await desktop.served?.(pageAsks(path));
      expect(await answer?.text()).toBe(INDEX);
    }
  });

  test('Given another host of the scheme, when it is asked, then nothing answers it', async () => {
    const answer = await desktop.served?.(new Request('tillerly-app://elsewhere/index.html'));

    expect(answer?.status).toBe(404);
  });

  test('Given development, when a page is asked, then Vite’s server answers it with its query, the policy letting its preamble and its HMR through', async () => {
    protocol = protocolWith('http://localhost:5173');
    network.answering(() => answered(200, { 'content-type': 'text/javascript' }, 'hmr'));

    const answer = await protocol.answer(pageAsks('/@vite/client?t=1'));

    expect(network.sent.at(0)?.url).toBe('http://localhost:5173/@vite/client?t=1');
    expect(await answer.text()).toBe('hmr');
    expect(answer.headers.get('content-security-policy')).toContain(
      "connect-src 'self' ws://localhost:5173",
    );
    expect(answer.headers.get('content-security-policy')).toContain(
      "script-src 'self' 'unsafe-inline'",
    );
  });
});
