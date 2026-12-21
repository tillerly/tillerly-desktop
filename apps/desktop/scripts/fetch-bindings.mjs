// Before `npm run package` builds an architecture that is not this machine's (D186): its keychain
// module, which npm installs for this machine's architecture alone, fetched from the tarball
// package-lock.json names, refused unless its integrity is the lockfile's, and unpacked into
// node_modules, where bundle:api's staging and electron-builder find it. The release workflow runs it
// with the architectures it builds (`--arch arm64,x64`); an architecture already installed is left.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { bindingOf, integrityOf, lockedOf } from './native-bindings.mjs';

const REPOSITORY = fileURLToPath(new URL('../../..', import.meta.url));

const { values } = parseArgs({ options: { arch: { type: 'string', default: process.arch } } });
const lock = JSON.parse(readFileSync(join(REPOSITORY, 'package-lock.json'), 'utf8'));

for (const arch of values.arch.split(',')) {
  const binding = bindingOf(process.platform, arch);
  const dir = join(REPOSITORY, 'node_modules', binding);
  if (existsSync(join(dir, 'package.json'))) {
    console.log(`${binding} for ${arch}: installed by npm.`);
    continue;
  }
  const locked = lockedOf(lock, binding);
  const response = await fetch(locked.resolved);
  if (!response.ok) {
    throw new Error(`${binding} ${locked.version}: ${locked.resolved} answered ${response.status}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (integrityOf(bytes) !== locked.integrity) {
    throw new Error(
      `${binding} ${locked.version}: the tarball's integrity is not package-lock.json's`,
    );
  }
  const scratch = mkdtempSync(join(tmpdir(), 'tillerly-binding-'));
  const tarball = join(scratch, 'package.tgz');
  writeFileSync(tarball, bytes);
  mkdirSync(dir, { recursive: true });
  execFileSync('tar', ['-xzf', tarball, '-C', dir, '--strip-components=1']);
  rmSync(scratch, { recursive: true, force: true });
  console.log(
    `${binding} ${locked.version} for ${arch}: fetched, its integrity package-lock.json's.`,
  );
}
