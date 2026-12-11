// Fails the build when a source file has no compiled output. `nest build` deletes dist/ first; a
// TypeScript build info kept outside it could claim files are built whose output is gone, and the
// build would succeed while emitting nothing for them. Run after every build:
//   node scripts/check-build-output.mjs [--dist <dir>]
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const distFlag = process.argv.indexOf('--dist');
const dist = distFlag > 0 ? process.argv[distFlag + 1] : join(root, 'dist');
const src = join(root, 'src');

const sources = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory()
      ? sources(path)
      : path.endsWith('.ts') && !path.endsWith('.d.ts')
        ? [path]
        : [];
  });

const missing = sources(src)
  .map((file) => relative(src, file).replace(/\.ts$/, '.js'))
  .filter((output) => !existsSync(join(dist, output)));

if (missing.length > 0) {
  console.error(
    `The build emitted nothing for ${missing.length} source files:\n${missing.map((file) => `  ${file}`).join('\n')}`,
  );
  process.exit(1);
}
console.log(
  `Build output complete: every source file of src/ has its .js in ${dist.startsWith(root) ? relative(root, dist) : dist}.`,
);
