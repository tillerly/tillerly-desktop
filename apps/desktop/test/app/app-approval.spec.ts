import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { JsonFileService } from '../../src/common/json-file.service';
import { BearerUtils } from '../../src/common/utils/bearer.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { RunnerConfig } from '../../src/config/config.interface';
import { AppSettingsService } from '../../src/app/app-settings.service';
import { AppApprovalService } from '../../src/app/approval/app-approval.service';
import type { ApprovalPhase } from '../../src/app/approval/approval.types';
import { ApprovalRulesUtils } from '../../src/app/approval/utils/approval-rules.utils';
import { ControlPlaneForwarder } from '../../src/app/dashboard/control-plane-forwarder.service';
import { ForwardedHeadersUtils } from '../../src/app/dashboard/utils/forwarded-headers.utils';
import { SignInEventsUtils } from '../../src/app/dashboard/utils/sign-in-events.utils';
import type { AppOptions } from '../../src/app/runner-app.types';
import { SignInTokenService } from '../../src/app/sign-in/sign-in-token.service';
import { AppWordsUtils } from '../../src/app/utils/app-words.utils';
import { DesktopInMemory, KeychainInMemory, NetworkInMemory, SocketInMemory } from './app-fakes';
import { CONTROL_PLANE, statusOf } from './app-fixtures';

// The pairing approved by the application itself (D180): a code on the control socket
// and a sign-in, and PUT /api/runners/mine { code } with the bearer; another machine of the person's
// paired, a native dialog, replace: true on yes, This machine's Try again on no.
const TOKEN = 'desktop-sign-in-token-of-bea';
const CODE = 'K7QX-M2PA';
const ANOTHER = {
  code: 'RUNNER_ON_ANOTHER_MACHINE',
  message: 'Your sessions run on bea-imac',
  machine: 'bea-imac',
  lastSeenAt: '2026-12-01T09:30:00.000Z',
  runningSessions: 2,
};

let dataDir: string;
let socket: SocketInMemory;
let network: NetworkInMemory;
let desktop: DesktopInMemory;
let tokens: SignInTokenService;
let approval: AppApprovalService;
let settings: AppSettingsService;
let phases: ApprovalPhase[];

const json = (status: number, body: object | null = null): Response =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const showing = (code: string): void => {
  socket.status.next(statusOf('not_paired', [], { code, approveUrl: null }));
};

// Until the approval under way answered.
const settled = (): Promise<void> =>
  vi.waitFor(() => expect(approval.phase.value).not.toBe('approving'));

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'tl-approval-'));
  const optional = new OptionalUtils();
  const config = { dataDir, version: '0.6.0' } as RunnerConfig;
  socket = new SocketInMemory();
  network = new NetworkInMemory();
  desktop = new DesktopInMemory();
  tokens = new SignInTokenService(new KeychainInMemory(), new JsonFileService(), config);
  await tokens.onModuleInit();
  settings = new AppSettingsService(
    new JsonFileService(),
    { url: CONTROL_PLANE } as AppOptions,
    config,
    join(dataDir, 'release.json'),
  );
  settings.onModuleInit();
  approval = new AppApprovalService(
    socket,
    tokens,
    new ControlPlaneForwarder(
      network,
      tokens,
      settings,
      new ForwardedHeadersUtils(new BearerUtils(), optional),
      new SignInEventsUtils(),
      config,
    ),
    desktop,
    new ApprovalRulesUtils(new JsonUtils()),
    new AppWordsUtils(optional),
    new ErrorUtils(),
    optional,
    settings,
  );
  phases = [];
  approval.phase.subscribe((phase) => phases.push(phase));
  approval.onApplicationBootstrap();
});

afterEach(async () => {
  approval.onApplicationShutdown();
  await rm(dataDir, { recursive: true, force: true });
});

describe('AppApprovalService', () => {
  test('Given a sign-in, when the Runner shows a code, then the application approves it once with the bearer — the same code told again approves nothing more', async () => {
    await tokens.keep({ token: TOKEN, controlPlane: CONTROL_PLANE });
    network.answering(() => json(200, { runner: null }));

    showing(CODE);
    await settled();
    showing(CODE);

    expect(network.sent).toHaveLength(1);
    expect(network.sent.at(0)?.method).toBe('PUT');
    expect(network.sent.at(0)?.url).toBe(`${CONTROL_PLANE}/api/runners/mine`);
    expect(network.sent.at(0)?.headers.authorization).toBe(`Bearer ${TOKEN}`);
    expect(JSON.parse(network.sent.at(0)?.body ?? '')).toEqual({ code: CODE });
    expect(phases).toEqual(['waiting', 'approving', 'approved']);
    expect(desktop.opened).toEqual([]);
  });

  test('Given no sign-in, when the Runner shows a code, then the approval waits; the person signs in, and it is approved', async () => {
    network.answering(() => json(200, { runner: null }));
    showing(CODE);
    expect(network.sent).toEqual([]);

    await tokens.keep({ token: TOKEN, controlPlane: CONTROL_PLANE });
    await settled();

    expect(network.sent).toHaveLength(1);
    expect(approval.phase.value).toBe('approved');
  });

  test('Given another machine of the person’s paired, when the code is approved, then the dialog names it, its sessions and when it was seen; yes sends replace: true', async () => {
    await tokens.keep({ token: TOKEN, controlPlane: CONTROL_PLANE });
    network.answering(() => json(409, ANOTHER)).answering(() => json(200, { runner: null }));
    desktop.answer = true;

    showing(CODE);
    await vi.waitFor(() => expect(approval.phase.value).toBe('approved'));

    expect(desktop.asked).toEqual([
      {
        title: 'Move your sessions here?',
        detail: expect.stringMatching(
          /^The 2 sessions running on bea-imac stop\. bea-imac was last seen .+\.$/,
        ),
        confirm: 'Move them here',
        cancel: 'Keep them there',
      },
    ]);
    expect(JSON.parse(network.sent.at(1)?.body ?? '')).toEqual({ code: CODE, replace: true });
    expect(phases).toEqual(['waiting', 'approving', 'asking', 'approving', 'approved']);
  });

  test('Given this machine’s own API, when a code is approved, then it replaces the pairing this machine had at once, nothing asked: no other machine reaches that API (D205)', async () => {
    vi.spyOn(settings, 'thisMachine').mockReturnValue(true);
    await tokens.keep({ token: TOKEN, controlPlane: CONTROL_PLANE });
    network.answering(() => json(200, { runner: null }));

    showing(CODE);
    await settled();

    expect(network.sent.map((sent) => JSON.parse(sent.body))).toEqual([
      { code: CODE, replace: true },
    ]);
    expect(desktop.asked).toEqual([]);
  });

  test('Given the person keeping their sessions there, then this machine stays with no Runner; Try again asks again', async () => {
    await tokens.keep({ token: TOKEN, controlPlane: CONTROL_PLANE });
    network.answering(() => json(409, ANOTHER)).answering(() => json(409, ANOTHER));
    desktop.answer = false;

    showing(CODE);
    await vi.waitFor(() => expect(approval.phase.value).toBe('declined'));
    await approval.again();

    expect(network.sent.map((sent) => JSON.parse(sent.body))).toEqual([
      { code: CODE },
      { code: CODE },
    ]);
    expect(desktop.asked).toHaveLength(2);
    expect(approval.phase.value).toBe('declined');
    expect(approval.details.value).toEqual({ otherMachine: 'bea-imac', reason: null });
  });

  test('Given a code the control plane refuses, or a control plane out of reach, then the approval says refused, and a new code is approved', async () => {
    await tokens.keep({ token: TOKEN, controlPlane: CONTROL_PLANE });
    network
      .answering(() => json(400, { code: 'PAIRING_CODE_REFUSED', message: 'x' }))
      .answering(() => json(200, { runner: null }));

    showing(CODE);
    await settled();
    expect(approval.phase.value).toBe('refused');
    expect(approval.details.value).toEqual({ otherMachine: null, reason: 'x' });
    showing('Z9ZZ-Z9ZZ');
    await vi.waitFor(() => expect(approval.phase.value).toBe('approved'));
    showing('Y8YY-Y8YY');
    await vi.waitFor(() => expect(approval.phase.value).toBe('refused'));
  });

  test('Given the sign-in ended (401), then its token is forgotten; signed in again, the same code is approved again', async () => {
    await tokens.keep({ token: TOKEN, controlPlane: CONTROL_PLANE });
    network
      .answering(() => json(401, { code: 'NOT_SIGNED_IN', message: 'x' }))
      .answering(() => json(200, { runner: null }));

    showing(CODE);
    await settled();
    expect(tokens.token()).toBeNull();
    await tokens.keep({ token: TOKEN, controlPlane: CONTROL_PLANE });

    await vi.waitFor(() => expect(approval.phase.value).toBe('approved'));
    expect(network.sent).toHaveLength(2);
  });
});
