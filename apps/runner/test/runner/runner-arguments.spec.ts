import { ConsoleLogger } from '@nestjs/common';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { RunnerConsoleLogger } from '../../src/runner/runner-console.logger';
import { runnerArgumentsSchema } from '../../src/runner/runner.validators';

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
    expect(runnerArgumentsSchema.parse({ url: 'https://tillerly.acme.example/app///' }).url).toBe(
      'https://tillerly.acme.example/app',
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
