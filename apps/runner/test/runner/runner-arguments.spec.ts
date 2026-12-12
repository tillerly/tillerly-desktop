import { ConsoleLogger } from '@nestjs/common';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { RunnerConsoleLogger } from '../../src/runner/runner-console.logger';
import { runnerArgumentsSchema } from '../../src/runner/runner.validators';
import { serviceArgumentsSchema } from '../../src/service/service.validators';

// How the Runner is started (D76): the control plane in https but on this machine, and the
// terminal showing the Runner's lines rather than Nest's start.

afterEach(() => {
  vi.restoreAllMocks();
});

describe('--url', () => {
  test.each(['https://tillerly.acme.example', 'http://127.0.0.1:4100', 'http://localhost:4100'])(
    'Given %s, when the Runner reads it, then it is taken',
    (url) => {
      expect(runnerArgumentsSchema.parse({ url }).url).toBe(url);
    },
  );

  test('Given a URL spelled with capitals and a trailing slash, when the Runner reads it, then it keeps one spelling of it', () => {
    expect(runnerArgumentsSchema.parse({ url: 'HTTPS://TILLERLY.acme.example/' }).url).toBe(
      'https://tillerly.acme.example',
    );
  });

  test.each([
    'http://tillerly.acme.example',
    'http://192.168.0.9:4100',
    'ftp://tillerly.acme.example',
  ])('Given %s, when the Runner reads it, then it refuses to start', (url) => {
    expect(runnerArgumentsSchema.safeParse({ url }).success).toBe(false);
  });
});

describe("The Runner's terminal", () => {
  test("Given Nest's start and the Runner's own line, when they are logged, then only the Runner's is shown", () => {
    const shown = vi.spyOn(ConsoleLogger.prototype, 'log').mockImplementation(() => undefined);
    const logger = new RunnerConsoleLogger();

    logger.log('Starting Nest application...', 'NestFactory');
    logger.log('RunnerModule dependencies initialized', 'InstanceLoader');
    logger.log('Not paired. To pair this Runner…', 'Runner');

    expect(shown.mock.calls).toEqual([['Not paired. To pair this Runner…', 'Runner']]);
  });
});

describe('tillerly-runner service … (D78; start, stop, restart and env since D157)', () => {
  test.each(['install', 'uninstall', 'status', 'start', 'stop', 'restart', 'env'])(
    'Given service %s, when the Runner reads it, then it is taken',
    (command) => {
      expect(serviceArgumentsSchema.parse({ positionals: ['service', command] })).toEqual({
        positionals: ['service', command],
        env: [],
        set: [],
        unset: [],
        json: false,
      });
    },
  );

  test('Given service status --json and service env with --set and --unset, when the Runner reads them, then it keeps them', () => {
    expect(
      serviceArgumentsSchema.parse({ positionals: ['service', 'status'], json: true }).json,
    ).toBe(true);
    expect(
      serviceArgumentsSchema.parse({
        positionals: ['service', 'env'],
        set: ['GCP_PROJECT'],
        unset: ['HTTPS_PROXY'],
      }),
    ).toMatchObject({ set: ['GCP_PROJECT'], unset: ['HTTPS_PROXY'] });
  });

  test('Given service install with --env names, when the Runner reads it, then it keeps them', () => {
    expect(
      serviceArgumentsSchema.parse({
        positionals: ['service', 'install'],
        env: ['HTTPS_PROXY', 'NO_PROXY'],
      }).env,
    ).toEqual(['HTTPS_PROXY', 'NO_PROXY']);
  });

  test.each([
    ['another command', { positionals: ['service', 'pause'] }],
    ['--env with start', { positionals: ['service', 'start'], env: ['PATH'] }],
    ['no command', { positionals: ['service'] }],
    ['--env with status', { positionals: ['service', 'status'], env: ['PATH'] }],
    ['--env naming no variable', { positionals: ['service', 'install'], env: ['HTTPS_PROXY=x'] }],
    ['--json with stop', { positionals: ['service', 'stop'], json: true }],
    ['--set with install', { positionals: ['service', 'install'], set: ['GCP_PROJECT'] }],
    ['--unset with status', { positionals: ['service', 'status'], unset: ['GCP_PROJECT'] }],
  ])('Given %s, when the Runner reads it, then it refuses', (_, args) => {
    expect(serviceArgumentsSchema.safeParse(args).success).toBe(false);
  });

  test('Given --service, when the Runner reads its start, then it is taken: its service starts it so', () => {
    expect(runnerArgumentsSchema.parse({ service: true }).service).toBe(true);
  });
});
