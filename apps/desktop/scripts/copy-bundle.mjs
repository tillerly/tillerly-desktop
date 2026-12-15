// What Tillerly Desktop carries of another package, once that package has built it with its own
// script (D200): the Runner's bundle (npm run bundle -w @tillerly/runner) as bundle/runner/main.js,
// and the dashboard's build (npm run build -w @tillerly/web) as bundle/dashboard.
//
//   node scripts/copy-bundle.mjs runner | dashboard
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const COPIES = {
  runner: { from: at('../runner/bundle/main.js'), to: at('bundle/runner/main.js') },
  dashboard: { from: at('../web/dist'), to: at('bundle/dashboard') },
};

const copy = COPIES[process.argv[2] ?? ''];
if (copy === undefined) {
  console.error(`Usage: node scripts/copy-bundle.mjs ${Object.keys(COPIES).join(' | ')}`);
  process.exit(1);
}
rmSync(copy.to, { recursive: true, force: true });
mkdirSync(dirname(copy.to), { recursive: true });
cpSync(copy.from, copy.to, { recursive: true });
