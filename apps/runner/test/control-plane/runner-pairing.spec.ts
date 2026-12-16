import type { PairingAsked } from '../../src/control-plane/control-plane.interface';
import { Logger } from '@nestjs/common';
import { mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonFileService } from '../../src/common/json-file.service';
import type { RunnerConfig } from '../../src/config/config.interface';
import type { ControlPlane } from '../../src/control-plane/control-plane.port';
import { RunnerPairingService } from '../../src/control-plane/pairing/runner-pairing.service';
import { ApiRefused, RunnerPairedElsewhere } from '../../src/control-plane/control-plane.errors';
import type { PauseUtils } from '../../src/common/utils/pause.utils';
import { RunnerCredentialsUtils } from '../../src/control-plane/utils/runner-credentials.utils';
import { PairingBrowserUtils } from '../../src/control-plane/utils/pairing-browser.utils';
import { PairingStartUtils } from '../../src/control-plane/utils/pairing-start.utils';
import { EnvironmentUtils } from '../../src/common/utils/environment.utils';
import { RunnerExitService } from '../../src/common/runner-exit.service';
import { NOT_PAIRED_UNDER_SERVICE } from '../../src/control-plane/control-plane.constants';
import type { RunnerStartOptions } from '../../src/config/config.interface';
import { processUtils } from '../common/runner-utils';
import type {
  PairingClaimAnswer,
  PairingRequestAnswer,
} from '../../src/protocol/runners/runners.types';
import { noPause } from '../common/pause-fixtures';

// A Runner waiting to be paired (D75), against an API that answers as the test scripts: which
// failures end its pairing — a new code printed — and which it waits out with the same code.

const URL = 'http://127.0.0.1:4199';
const TOKEN = 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O';

let dir: string;
let credentials: RunnerCredentialsUtils;
let warnings: string[];

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'atw-runner-pairing-'));
  credentials = new RunnerCredentialsUtils(
    { credentialsPath: join(dir, 'credentials.json') } as RunnerConfig,
    new JsonFileService(),
  );
  warnings = [];
  vi.spyOn(Logger.prototype, 'warn').mockImplementation((message: unknown) => {
    warnings.push(String(message));
  });
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await rm(dir, { recursive: true, force: true });
});

describe('The pairing forgotten (D180)', () => {
  test('Given a Runner paired, when its credentials are forgotten, then they are gone and the folder keeps that a pairing was forgotten here, never its token', async () => {
    await credentials.write({ url: URL, token: TOKEN });
    await credentials.remove();

    expect(credentials.read()).toBeNull();
    expect(await readdir(dir)).toEqual(['forgotten.json']);
    expect(await readFile(join(dir, 'forgotten.json'), 'utf8')).not.toContain(TOKEN);
  });

  test('Given a folder where it cannot be kept that the pairing was forgotten, when the credentials are forgotten, then they are gone all the same', async () => {
    await credentials.write({ url: URL, token: TOKEN });
    await mkdir(join(dir, 'forgotten.json'));

    await expect(credentials.remove()).rejects.toThrow();

    expect(credentials.read()).toBeNull();
  });
});

const pairing = (n: number): PairingRequestAnswer => ({
  code: `CODE-000${n}`,
  secret: `secret-${n}-${'x'.repeat(40)}`,
  approveUrl: `http://127.0.0.1:5173/settings/runner?code=CODE-000${n}`,
});

const refusal = (status: number, code: string) =>
  new ApiRefused(status, code, `${code} as the API says`);

type Step<T> = () => Promise<T>;

// The API's answers, one per request, in order; the last one is repeated.
const scripted = <T>(steps: Step<T>[]) => {
  let at = 0;
  return () => {
    const step = steps[Math.min(at, steps.length - 1)] as Step<T>;
    at += 1;
    return step();
  };
};

const pairingOver = (
  requests: Step<PairingRequestAnswer>[],
  claims: Step<PairingClaimAnswer>[],
) => {
  const asked: string[] = [];
  const request = scripted(requests);
  const claim = scripted(claims);
  const api = {
    requestPairing: () => request(),
    claimPairing: (_url: string, { secret }: { secret: string }) => {
      asked.push(secret);
      return claim();
    },
  } as unknown as ControlPlane;
  const pause = noPause();
  const service = pairingServiceOf(api, pause, START);
  return { service, asked };
};

// Started as npm run dev starts it: no --url, never a browser (and no terminal under the tests).
const START: RunnerStartOptions = {
  url: URL,
  urlGiven: false,
  name: 'machine',
  browser: false,
  mode: 'terminal',
};

const pairingServiceOf = (
  api: ControlPlane,
  pause: PauseUtils,
  options: RunnerStartOptions,
  exit = new RunnerExitService(),
) => {
  const browser = new PairingBrowserUtils(processUtils(), new EnvironmentUtils(), options);
  return new RunnerPairingService(
    api,
    credentials,
    pause,
    new ErrorUtils(),
    browser,
    new PairingStartUtils(),
    exit,
    options,
  );
};

const pending = () => Promise.resolve<PairingClaimAnswer>({ status: 'pending' });
const paired = () =>
  Promise.resolve<PairingClaimAnswer>({ status: 'paired', token: TOKEN, memberName: 'Bea' });
const failing = (error: Error) => () => Promise.reject(error);

describe('A Runner waiting to be paired (D75)', () => {
  test('Given its member approves the code, when the Runner asks, then it keeps the URL and its token', async () => {
    const { service } = pairingOver([() => Promise.resolve(pairing(1))], [pending, paired]);

    await service.untilPaired(() => false);

    expect(credentials.read()).toEqual({ url: URL, token: TOKEN });
    expect(warnings).toEqual([]);
  });

  test('Given a Runner asking, when its code is given and then approved, then the pairing it asks for is told with its control plane, then with its code and link, then gone once paired (D157)', async () => {
    const { service } = pairingOver([() => Promise.resolve(pairing(1))], [pending, paired]);
    const told: (PairingAsked | null)[] = [];
    service.asked.subscribe((asked) => told.push(asked));

    await service.untilPaired(() => false);

    expect(told).toEqual([
      null,
      { controlPlane: URL, code: null, approveUrl: null },
      { controlPlane: URL, code: pairing(1).code, approveUrl: pairing(1).approveUrl },
      null,
    ]);
  });

  test('Given the API failing while the Runner waits, when it asks, then it keeps its pairing and its code, logs the failure once, and is paired by that code', async () => {
    const { service, asked } = pairingOver(
      [() => Promise.resolve(pairing(1)), () => Promise.resolve(pairing(2))],
      [
        failing(refusal(500, 'INTERNAL_ERROR')),
        failing(refusal(503, 'UNAVAILABLE')),
        failing(new TypeError('fetch failed')),
        paired,
      ],
    );

    await service.untilPaired(() => false);

    expect(new Set(asked)).toEqual(new Set([pairing(1).secret]));
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('INTERNAL_ERROR');
    expect(credentials.read()).toEqual({ url: URL, token: TOKEN });
  });

  test('Given the API answering between two outages, when the Runner asks, then each outage is logged once', async () => {
    const { service } = pairingOver(
      [() => Promise.resolve(pairing(1))],
      [
        failing(new TypeError('fetch failed')),
        failing(new TypeError('fetch failed')),
        pending,
        failing(refusal(500, 'INTERNAL_ERROR')),
        failing(refusal(500, 'INTERNAL_ERROR')),
        paired,
      ],
    );

    await service.untilPaired(() => false);

    expect(warnings).toEqual([
      expect.stringContaining('fetch failed'),
      expect.stringContaining('INTERNAL_ERROR'),
    ]);
  });

  test('Given an answer the Runner cannot read, when it asks, then it says so once and keeps waiting with the same code', async () => {
    const { service, asked } = pairingOver(
      [() => Promise.resolve(pairing(1))],
      [failing(new Error('Invalid input: expected "pending" or "paired"')), pending, paired],
    );

    await service.untilPaired(() => false);

    expect(new Set(asked)).toEqual(new Set([pairing(1).secret]));
    expect(warnings).toEqual([expect.stringContaining('Invalid input')]);
  });

  test('Given its pairing expired, when the Runner asks, then it asks for a new one and is paired by the new code', async () => {
    const { service, asked } = pairingOver(
      [() => Promise.resolve(pairing(1)), () => Promise.resolve(pairing(2))],
      [failing(refusal(401, 'PAIRING_EXPIRED')), paired],
    );

    await service.untilPaired(() => false);

    expect(asked).toEqual([pairing(1).secret, pairing(2).secret]);
    expect(credentials.read()).toEqual({ url: URL, token: TOKEN });
  });

  test('Given the API refusing to pair it again and again, when the Runner asks to be paired, then it logs once until the API answers', async () => {
    const { service } = pairingOver(
      [
        failing(refusal(500, 'INTERNAL_ERROR')),
        failing(refusal(500, 'INTERNAL_ERROR')),
        failing(refusal(500, 'INTERNAL_ERROR')),
        () => Promise.resolve(pairing(1)),
      ],
      [paired],
    );

    await service.untilPaired(() => false);

    expect(warnings).toHaveLength(1);
    expect(credentials.read()).toEqual({ url: URL, token: TOKEN });
  });

  test('Given the Runner stopping, when it waits, then it returns without credentials', async () => {
    let stops = 0;
    const { service } = pairingOver([() => Promise.resolve(pairing(1))], [pending]);

    await service.untilPaired(() => (stops += 1) > 3);

    expect(credentials.read()).toBeNull();
  });
});

describe('Its browser, once per code (D77)', () => {
  test('Given a pairing that expires, when the Runner is paired by its second code, then the browser was opened on each link once, however often it asked', async () => {
    const opened = vi
      .spyOn(PairingBrowserUtils.prototype, 'open')
      .mockImplementation(() => undefined);
    const { service } = pairingOver(
      [() => Promise.resolve(pairing(1)), () => Promise.resolve(pairing(2))],
      [pending, pending, failing(refusal(401, 'PAIRING_EXPIRED')), pending, paired],
    );

    await service.untilPaired(() => false);

    expect(opened.mock.calls).toEqual([[pairing(1).approveUrl], [pairing(2).approveUrl]]);
  });
});

describe('Its start, against the control plane of its pairing', () => {
  const OTHER = 'https://tillerly.acme.example';
  const api = {} as ControlPlane;
  const pause = noPause();
  const startedWith = (options: Partial<RunnerStartOptions>) =>
    pairingServiceOf(api, pause, { ...START, ...options });

  test('Given a Runner paired with one control plane, when it is started with a --url naming another, then it refuses to start, naming both', async () => {
    await credentials.write({ url: URL, token: TOKEN });

    const start = () => startedWith({ url: OTHER, urlGiven: true }).onModuleInit();

    expect(start).toThrow(RunnerPairedElsewhere);
    expect(start).toThrow(`paired with ${URL}. To pair it with ${OTHER}`);
  });

  test.each([
    ['its own control plane named', { url: URL, urlGiven: true }],
    ['no --url', { url: OTHER, urlGiven: false }],
  ])('Given a paired Runner, when it is started with %s, then it starts', async (_, options) => {
    await credentials.write({ url: URL, token: TOKEN });

    expect(() => startedWith(options).onModuleInit()).not.toThrow();
  });

  test('Given a Runner not paired, when it is started with any --url, then it starts', () => {
    expect(() => startedWith({ url: OTHER, urlGiven: true }).onModuleInit()).not.toThrow();
  });
});

describe('Started by its service', () => {
  test('Given no credentials, when a Runner started by its service would be paired, then it asks for no pairing nobody could approve, and asks its process to end, saying why', async () => {
    const requested = vi.fn();
    const api = { requestPairing: requested } as unknown as ControlPlane;
    const pause = noPause();
    const exit = new RunnerExitService();
    let checks = 0;

    await pairingServiceOf(api, pause, { ...START, mode: 'service' }, exit).untilPaired(
      () => (checks += 1) > 3,
    );

    expect(requested).not.toHaveBeenCalled();
    await expect(exit.asked).resolves.toBe(NOT_PAIRED_UNDER_SERVICE);
  });

  test('Given its process asked to end twice, when main.ts reads why, then the first reason is the one said', async () => {
    const exit = new RunnerExitService();

    exit.request('first');
    exit.request('second');

    await expect(exit.asked).resolves.toBe('first');
  });
});
