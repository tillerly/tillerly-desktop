import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { TEST_WORKERS } from '../../scripts/vitest-shared.mjs';

// The tests' own home: the specs that run the Runner in their
// process (run-planner.spec.ts) find its clones through git, which reads the person's ~/.gitconfig —
// an `insteadOf` rule there rewrites a remote — and the Runner's GitUtils strips GIT_* from git's
// environment. The home holds git's identity alone, for the commits the tests make.
const TEST_HOME = join(tmpdir(), 'tillerly-api-test-home');
mkdirSync(TEST_HOME, { recursive: true });
writeFileSync(join(TEST_HOME, '.gitconfig'), '[user]\n\tname = Acme\n\temail = dev@acme.test\n');

// The API's tests read the Runner's protocol from its sources, as the typecheck does: no build first;
// and the rest of the Runner (`@runner/*`), for the tests that run both processes.
export default defineConfig({
  resolve: {
    alias: {
      '@tillerly/runner/protocol': fileURLToPath(
        new URL('../runner/src/protocol', import.meta.url),
      ),
      '@runner': fileURLToPath(new URL('../runner', import.meta.url)),
    },
  },
  test: {
    // Half the machine's cores (scripts/vitest-shared.mjs).
    maxWorkers: TEST_WORKERS,
    include: ['test/**/*.spec.ts'],
    environment: 'node',
    // Once per run: the template database every spec's database is a copy of (D113).
    globalSetup: ['test/global-setup.ts'],
    // The key of the hashes (D95), the platform's token (D114) and, in development, the development
    // password (D115), which the configuration requires:
    // TEST_TOKEN_KEY and TEST_PLATFORM_TOKEN of test/common/test-config.ts, which app-config.spec.ts
    // checks the configuration reads.
    env: {
      TILLERLY_TOKEN_KEY: Buffer.alloc(32, 7).toString('base64'),
      TILLERLY_PLATFORM_TOKEN: Buffer.alloc(32, 9).toString('base64'),
      // The key of the stored credentials in production (D127): TEST_CREDENTIALS_KEY.
      TILLERLY_CREDENTIALS_KEY: Buffer.alloc(32, 5).toString('base64'),
      // The development password (D115): TEST_DEV_PASSWORD.
      TILLERLY_DEV_PASSWORD: 'a development password',
      // The SMTP server: TEST_SMTP_URL. No test sends through it: a spec that sends replaces the
      // Mailer with FakeMailer (test/common/fake-mailer.ts).
      TILLERLY_SMTP_URL: 'smtp://127.0.0.1:1025',
      // The tests' own home, above.
      HOME: TEST_HOME,
      XDG_CONFIG_HOME: join(TEST_HOME, '.config'),
    },
  },
});
