// npm run bundle:desktop (D200): Tillerly Desktop's programs, from its build (tsc's dist/, whose
// rootDir is apps/ so that the API's contracts and the Runner's protocol it reads are compiled beside
// it, D200), bundled by esbuild into bundle/desktop — the main process, its two preloads and the API's
// supervisor, which the API's service runs —, the contracts and the protocol bundled in by their
// aliases; then its icons into bundle/assets and the release's control plane beside the main process.
import { build } from 'esbuild';
import { cpSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const SOURCES = at('dist/desktop/src');

// The bundle of a Node program: its packages external — the application's node_modules has them —,
// the contracts and the protocol bundled in.
const NODE_PROGRAM = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22.12',
  packages: 'external',
  minify: true,
  keepNames: true,
  legalComments: 'none',
  alias: {
    '@tillerly/contracts': at('dist/api/src'),
    '@tillerly/runner/protocol': at('dist/runner/src/protocol'),
  },
};

// A preload: Electron's alone is external, the rest bundled.
const PRELOAD = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22.12',
  external: ['electron'],
  minify: true,
  legalComments: 'none',
  alias: NODE_PROGRAM.alias,
};

const PROGRAMS = [
  { options: NODE_PROGRAM, entry: 'app/main.js', out: 'bundle/desktop/main.js' },
  { options: NODE_PROGRAM, entry: 'service/api/main.js', out: 'bundle/desktop/api-service.js' },
  { options: PRELOAD, entry: 'app/preload.js', out: 'bundle/desktop/preload.js' },
  {
    options: PRELOAD,
    entry: 'app/dashboard-preload.js',
    out: 'bundle/desktop/dashboard-preload.js',
  },
];

for (const program of PROGRAMS) {
  await build({
    bundle: program.options.bundle,
    platform: program.options.platform,
    format: program.options.format,
    target: program.options.target,
    packages: program.options.packages,
    external: program.options.external,
    minify: program.options.minify,
    keepNames: program.options.keepNames,
    legalComments: program.options.legalComments,
    alias: program.options.alias,
    entryPoints: [`${SOURCES}/${program.entry}`],
    outfile: at(program.out),
    logLevel: 'warning',
  });
}
cpSync(at('assets'), at('bundle/assets'), { recursive: true });
await import('./write-release.mjs');
