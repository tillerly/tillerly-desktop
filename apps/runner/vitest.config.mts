import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';
import { TEST_WORKERS } from '../../scripts/vitest-shared.mjs';

// The tests' own home: git reads the person's ~/.gitconfig — an
// `insteadOf` rule there rewrites the remotes the tests' clones are found by — and GitUtils strips
// GIT_* from git's environment, so GIT_CONFIG_GLOBAL cannot keep them from it. The home holds git's
// identity alone, for the commits the tests make.
const TEST_HOME = join(tmpdir(), 'tillerly-runner-test-home');
mkdirSync(TEST_HOME, { recursive: true });
writeFileSync(join(TEST_HOME, '.gitconfig'), '[user]\n\tname = Acme\n\temail = dev@acme.test\n');

// The Runner stands alone: its tests read nothing of another package.
export default defineConfig({
  test: {
    // Half the machine's cores (scripts/vitest-shared.mjs).
    maxWorkers: TEST_WORKERS,
    include: ['test/**/*.spec.ts'],
    environment: 'node',
    env: {
      HOME: TEST_HOME,
      XDG_CONFIG_HOME: join(TEST_HOME, '.config'),
    },
  },
});
