// What Tillerly Desktop carries of another package, once that package has built it with its own
// script (D200): the Runner's bundle (npm run bundle -w @tillerly/runner) as bundle/runner/main.js,
// its package's name and version beside it — the Runner reads its version from its own package.json,
// and ends at its start when it finds none above it —, and the dashboard's build (npm run build -w
// @tillerly/web) as bundle/dashboard.
//
//   node scripts/copy-bundle.mjs runner | dashboard
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const COPIES = {
  runner: {
    from: at('../runner/bundle/main.js'),
    to: at('bundle/runner/main.js'),
    identity: at('../runner/package.json'),
  },
  dashboard: { from: at('../web/dist'), to: at('bundle/dashboard'), identity: null },
};

const copy = COPIES[process.argv[2] ?? ''];
if (copy === undefined) {
  console.error(`Usage: node scripts/copy-bundle.mjs ${Object.keys(COPIES).join(' | ')}`);
  process.exit(1);
}
rmSync(copy.to, { recursive: true, force: true });
mkdirSync(dirname(copy.to), { recursive: true });
cpSync(copy.from, copy.to, { recursive: true });
if (copy.identity !== null) {
  const { name, version } = JSON.parse(readFileSync(copy.identity, 'utf8'));
  const beside = join(dirname(copy.to), 'package.json');
  writeFileSync(beside, `${JSON.stringify({ name, version }, null, 2)}\n`);
}
