import type { RunnerHost } from '../../src/config/config.interface';

// The machine a command of the service runs in, as a test states it: a Runner installed, a terminal holding a secret the service must not record.
export const hostOf = (overrides: Partial<RunnerHost> = {}): RunnerHost => ({
  platform: 'darwin',
  homeDir: '/Users/bea',
  uid: 501,
  user: 'bea',
  node: '/Users/bea/.nvm/versions/node/v22.12.0/bin/node',
  script:
    '/Users/bea/.nvm/versions/node/v22.12.0/lib/node_modules/@tillerly/runner/dist/runner/main.js',
  environment: {
    PATH: '/Users/bea/.nvm/versions/node/v22.12.0/bin:/usr/bin:/bin',
    LANG: 'en_GB.UTF-8',
    HOME: '/Users/bea',
    GITHUB_TOKEN: 'ghp_secret',
    HTTPS_PROXY: 'http://proxy.acme.example:3128',
  },
  ...overrides,
});
