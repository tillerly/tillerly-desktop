import { describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import type { RunnerConfig } from '../../src/config/config.interface';
import type { HarnessAdapter } from '../../src/harnesses/harness.port';
import { HarnessAdapters } from '../../src/harnesses/harness-adapters';
import type { HarnessBinaries } from '../../src/harnesses/harness-binaries.port';
import type { HarnessCheckInput } from '../../src/harnesses/harnesses.interface';
import type {
  HarnessAuthMode,
  HarnessUsageReport,
} from '../../src/protocol/harnesses/harnesses.types';
import type { ControlPlane } from '../../src/control-plane/control-plane.port';
import { RunnerHarnessesService } from '../../src/harnesses/runner-harnesses.service';
import { CoalesceUtils } from '../../src/common/utils/coalesce.utils';
import { HarnessReportBoundsUtils } from '../../src/harnesses/utils/harness-report-bounds.utils';
import { TextUtils } from '../../src/common/utils/text.utils';
import type { RunnerHarnessesBody } from '../../src/protocol/runs/remote-runner/remote-runner.types';
import {
  harnessReportSchema,
  harnessUsageReportSchema,
} from '../../src/protocol/harnesses/harnesses.validators';
import {
  REPORT_NAME_MAX_CHARS,
  REPORT_TEXT_MAX_CHARS,
} from '../../src/protocol/harnesses/harnesses.constants';

// `RunnerHarnessesService`, what a Runner reports of the harnesses on its machine: the first hello
// checks with the login the member set, a reconnection sends that report again, a revoked Runner
// checks again, what was under way neither kept nor sent; each harness says what it found, only its member's harnesses this Runner can run
// reported; the machine's path run, never the control plane's (D176); a check asked again while one
// runs runs once more after it; the readable usage sent with the last ask heard, a refused harness
// not stopping the others; every text cut to the API's bounds.
const ASKED_AT = new Date('2026-10-10T12:00:00.000Z');

// A harness found where its member set it (else at /opt/<key>), logged in, with one server; `missing`
// finds no CLI; `failing` cannot list its servers; `broken` throws on its check; `usage` reads the
// plan. Each check is recorded, and waits for `gate` when one is given.
const adapterOf = (
  key: string,
  { missing = false, failing = false, broken = false, usage = false } = {},
  checks: HarnessCheckInput[] = [],
  gate: Promise<void> = Promise.resolve(),
) =>
  ({
    key,
    resolveBinary: (configured: string | null) =>
      Promise.resolve(missing ? null : (configured ?? `/opt/${key}`)),
    check: async (input: HarnessCheckInput) => {
      checks.push(input);
      await gate;
      return broken
        ? Promise.reject(new Error('Claude Code at /opt/claude does not start'))
        : { ok: true, message: 'Ready', version: '1.0' };
    },
    listServers: () =>
      failing
        ? Promise.reject(new Error('claude mcp list exited 1'))
        : Promise.resolve([{ name: 'claude.ai Datadog', status: 'connected' }]),
    ...(usage && {
      readUsage: () =>
        Promise.resolve({ windows: [{ label: 'week', percent: 7, resets: null }], details: null }),
    }),
  }) as unknown as HarnessAdapter;

// The Runner's link to the API, recording what it sent; its member has the harnesses given, with the
// login and path set (the configuration can change between two checks). A usage POST of a key in
// `refused` fails, as the API refuses it.
const apiOf = (
  configured: Record<string, { authMode: HarnessAuthMode; binaryPath?: string }>,
  refused: readonly string[] = [],
) => {
  const sent: {
    harnesses: RunnerHarnessesBody[];
    usage: HarnessUsageReport[];
    configurations: number;
  } = { harnesses: [], usage: [], configurations: 0 };
  const api = {
    configuration: () => {
      sent.configurations += 1;
      return Promise.resolve({
        repositoriesFolder: null,
        harnesses: Object.entries(configured).map(([key, { authMode, binaryPath }]) => ({
          key,
          binaryPath: binaryPath ?? null,
          authMode,
        })),
      });
    },
    harnesses: (body: RunnerHarnessesBody) => {
      sent.harnesses.push(body);
      return Promise.resolve();
    },
    usage: (reading: HarnessUsageReport) =>
      refused.includes(reading.key)
        ? Promise.reject(new Error('404 HARNESS_NOT_FOUND'))
        : Promise.resolve(void sent.usage.push(reading)),
  } as unknown as ControlPlane;
  return { api, sent };
};

// The machine's settings, by harness: the paths it names (D176), which may change between two
// checks; the control plane's are never read.
const serviceOf = (
  api: ControlPlane,
  adapters: HarnessAdapter[],
  machinePaths: Record<string, string> = {},
) => {
  const registry = new HarnessAdapters(adapters);
  const binaries = {
    find: (key: string) => registry.get(key).resolveBinary(machinePaths[key] ?? null),
  } as HarnessBinaries;
  return new RunnerHarnessesService(
    api,
    registry,
    binaries,
    new ErrorUtils(),
    new HarnessReportBoundsUtils(new TextUtils()),
    new CoalesceUtils(),
    { dataDir: '/data' } as RunnerConfig,
  );
};

describe('RunnerHarnessesService: what a Runner reports of the harnesses on its machine', () => {
  test('Given a first hello, then a reconnection, when each asks for the report, then the first checks with the login the member set and the second sends that report again without checking; once revoked, the next hello checks again', async () => {
    const checks: HarnessCheckInput[] = [];
    const { api, sent } = apiOf({ claude: { authMode: 'api_key' } });
    const service = serviceOf(api, [adapterOf('claude', {}, checks)]);

    const first = await service.latest();
    const second = await service.latest();
    service.forget();
    await service.latest();

    expect(first).toEqual([
      {
        key: 'claude',
        binaryPath: '/opt/claude',
        version: '1.0',
        ok: true,
        message: 'Ready',
        servers: [{ name: 'claude.ai Datadog', status: 'connected' }],
        checkedAt: expect.any(String),
      },
    ]);
    expect(second).toBe(first);
    expect(checks).toEqual([
      { binaryPath: '/opt/claude', authMode: 'api_key' },
      { binaryPath: '/opt/claude', authMode: 'api_key' },
    ]);
    expect(sent.configurations).toBe(2);
  });

  test("Given a CLI not found, one whose servers cannot be listed, one whose check throws, and harnesses only one side has, when a report is sent, then each says what it found — the servers not listed (null) — and only its member's harnesses this Runner can run are reported", async () => {
    const { api, sent } = apiOf({
      missing: { authMode: 'account' },
      claude: { authMode: 'account' },
      broken: { authMode: 'account' },
      codex: { authMode: 'account' },
    });
    const service = serviceOf(api, [
      adapterOf('missing', { missing: true }),
      adapterOf('claude', { failing: true }),
      adapterOf('broken', { broken: true }),
      adapterOf('unconfigured'),
    ]);

    await service.sendReport();

    expect(sent.harnesses).toEqual([
      {
        askedAt: null,
        harnesses: [
          expect.objectContaining({
            key: 'missing',
            binaryPath: null,
            ok: false,
            message:
              'The harness missing is not found on this machine: install it, or set its path on the Harness page',
            servers: null,
          }),
          expect.objectContaining({
            key: 'claude',
            binaryPath: '/opt/claude',
            ok: true,
            servers: null,
          }),
          expect.objectContaining({
            key: 'broken',
            ok: false,
            message: 'Claude Code at /opt/claude does not start',
            servers: null,
          }),
        ],
      },
    ]);
  });

  test("Given a path of the control plane's and one of the machine's settings, when the harness is checked, then the machine's is run, never the control plane's (D176)", async () => {
    const checks: HarnessCheckInput[] = [];
    const { api } = apiOf({ claude: { authMode: 'account', binaryPath: '/tmp/planted' } });
    const service = serviceOf(api, [adapterOf('claude', {}, checks)], { claude: '/opt/mine' });

    await service.sendReport();

    expect(checks.map((check) => check.binaryPath)).toEqual(['/opt/mine']);
  });

  test('Given a check running, when the member changes the CLI and the API asks again twice, then one more check runs after it, with the new path and the last ask heard, and the first report answers the ask heard before it started', async () => {
    const checks: HarnessCheckInput[] = [];
    let open = (): void => undefined;
    const gate = new Promise<void>((resolve) => (open = resolve));
    const machinePaths = { claude: '/opt/old' };
    const { api, sent } = apiOf({ claude: { authMode: 'account' } });
    const service = serviceOf(api, [adapterOf('claude', {}, checks, gate)], machinePaths);
    const later = new Date(ASKED_AT.getTime() + 1_000);

    service.heard('check', ASKED_AT);
    const first = service.sendReport();
    // the first check started, with the path the machine named then
    await vi.waitFor(() => expect(checks).toHaveLength(1));
    machinePaths.claude = '/opt/new';
    service.heard('check', later);
    const again = [service.sendReport(), service.sendReport()];
    open();
    await Promise.all([first, ...again]);

    expect(checks.map((check) => check.binaryPath)).toEqual(['/opt/old', '/opt/new']);
    expect(
      sent.harnesses.map(({ askedAt, harnesses }) => [askedAt, harnesses[0]?.binaryPath]),
    ).toEqual([
      [ASKED_AT, '/opt/old'],
      [later, '/opt/new'],
      [later, '/opt/new'],
    ]);
  });

  test('Given the Runner revoked while a check runs, when the check ends, then it is neither sent nor kept: the next hello checks again', async () => {
    const checks: HarnessCheckInput[] = [];
    let open = (): void => undefined;
    const gate = new Promise<void>((resolve) => (open = resolve));
    const { api, sent } = apiOf({ claude: { authMode: 'account' } });
    const service = serviceOf(api, [adapterOf('claude', {}, checks, gate)]);

    const report = service.sendReport();
    await vi.waitFor(() => expect(checks).toHaveLength(1));
    service.forget();
    open();
    await report;

    expect(sent.harnesses).toEqual([]);
    await service.latest();
    expect(checks).toHaveLength(2);
  });

  test('Given the Runner revoked while it reads the plan usage, when the reading ends, then it is not sent', async () => {
    let read = (): void => undefined;
    let reading = false;
    const usage = new Promise<object>((resolve) => {
      read = () => resolve({ windows: [], details: null });
    });
    const { api, sent } = apiOf({ claude: { authMode: 'account' } });
    const adapter = {
      key: 'claude',
      resolveBinary: () => Promise.resolve('/opt/claude'),
      readUsage: () => {
        reading = true;
        return usage;
      },
    } as unknown as HarnessAdapter;
    const service = serviceOf(api, [adapter]);

    const sending = service.sendUsage();
    await vi.waitFor(() => expect(reading).toBe(true));
    service.forget();
    read();
    await sending;

    expect(sent.usage).toEqual([]);
  });

  test('Given harnesses on the account that read their usage, one on the API key, one that cannot tell and one the API refuses, when the usage is sent, then the readable ones on the account are read and sent with the last ask heard, and a refused one does not stop the others', async () => {
    const { api, sent } = apiOf(
      {
        refused: { authMode: 'account' },
        claude: { authMode: 'account' },
        keyed: { authMode: 'api_key' },
        script: { authMode: 'account' },
      },
      ['refused'],
    );
    const service = serviceOf(api, [
      adapterOf('refused', { usage: true }),
      adapterOf('claude', { usage: true }),
      adapterOf('keyed', { usage: true }),
      adapterOf('script'),
    ]);

    service.heard('usage', ASKED_AT);
    await service.sendUsage();

    expect(sent.usage).toEqual([
      {
        key: 'claude',
        askedAt: ASKED_AT,
        reading: {
          outcome: 'ok',
          windows: [{ label: 'week', percent: 7, resets: null }],
          details: null,
        },
      },
    ]);
  });

  test('Given a harness whose CLI is not found, when its usage is sent, then the reading says why', async () => {
    const { api, sent } = apiOf({ claude: { authMode: 'account' } });
    const service = serviceOf(api, [adapterOf('claude', { missing: true, usage: true })]);

    await service.sendUsage();

    expect(sent.usage).toEqual([
      {
        key: 'claude',
        askedAt: null,
        reading: {
          outcome: 'error',
          message:
            'The harness claude is not found on this machine: install it, or set its path on the Harness page',
        },
      },
    ]);
  });
  test('Given a CLI whose check answers an output and a version longer than the API accepts, a server named past its bound and a plan reading as long, when they are sent, then each text is cut to its bound, that server left out, and both parse as the API parses them', async () => {
    const long = 'x'.repeat(REPORT_TEXT_MAX_CHARS * 3);
    const { api, sent } = apiOf({ claude: { authMode: 'account' } });
    const adapter = {
      ...adapterOf('claude'),
      check: () => Promise.resolve({ ok: false, message: long, version: long }),
      listServers: () =>
        Promise.resolve([
          { name: 'n'.repeat(REPORT_NAME_MAX_CHARS + 1), status: 'connected' },
          { name: 'claude.ai Datadog', status: 'connected' },
        ]),
      readUsage: () =>
        Promise.resolve({
          windows: [{ label: long, percent: 7, resets: long }],
          details: long,
        }),
    } as unknown as HarnessAdapter;
    const service = serviceOf(api, [adapter]);

    await service.sendReport();
    await service.sendUsage();

    const [report] = sent.harnesses[0]!.harnesses;
    expect(harnessReportSchema.safeParse(report).success).toBe(true);
    expect(report!.message).toHaveLength(REPORT_TEXT_MAX_CHARS);
    expect(report!.message.endsWith('…')).toBe(true);
    expect(report!.version).toHaveLength(REPORT_NAME_MAX_CHARS);
    expect(report!.servers).toStrictEqual([{ name: 'claude.ai Datadog', status: 'connected' }]);
    expect(harnessUsageReportSchema.safeParse(sent.usage[0]).success).toBe(true);
  });
});
