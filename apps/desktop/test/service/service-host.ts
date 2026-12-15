import type { RunnerHost } from '../../src/config/config.interface';

// The machine a command of the service runs in, as a test states it: the application's binary and
// the folder of its bundles, a process holding a secret the service must not record. Each field the
// test names replaces the default's.
export const hostOf = (overrides: Partial<RunnerHost> = {}): RunnerHost => ({
  platform: overrides.platform ?? 'darwin',
  homeDir: overrides.homeDir ?? '/Users/bea',
  uid: overrides.uid ?? 501,
  user: overrides.user ?? 'bea',
  node: overrides.node ?? '/Applications/Tillerly.app/Contents/MacOS/Tillerly',
  bundleDir: overrides.bundleDir ?? '/Applications/Tillerly.app/Contents/Resources/app.asar/bundle',
  environment: overrides.environment ?? {
    PATH: '/Users/bea/.nvm/versions/node/v22.12.0/bin:/usr/bin:/bin',
    LANG: 'en_GB.UTF-8',
    HOME: '/Users/bea',
    GITHUB_TOKEN: 'ghp_secret',
    HTTPS_PROXY: 'http://proxy.acme.example:3128',
  },
});
