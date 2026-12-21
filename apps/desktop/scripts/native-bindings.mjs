// The keychain module every architecture's application must carry (D186): `@napi-rs/keyring`'s native
// binding, which npm installs for the machine's architecture alone. A macOS build of both
// architectures on one machine fetches the other's at the version and integrity package-lock.json names
// (fetch-bindings.mjs), and each application electron-builder packs is checked for its own before it
// is signed (package.mjs's afterPack): without it the application does not start.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// `@napi-rs/keyring`'s binding, by the system and the architecture of a build.
export const KEYRING_BINDINGS = {
  'darwin-arm64': '@napi-rs/keyring-darwin-arm64',
  'darwin-x64': '@napi-rs/keyring-darwin-x64',
  'linux-arm64': '@napi-rs/keyring-linux-arm64-gnu',
  'linux-x64': '@napi-rs/keyring-linux-x64-gnu',
};

// Where an application loads a binding from, below Resources/app.asar.unpacked (ASAR_UNPACKED): the
// main process's node_modules, and the API's.
export const BINDING_HOMES = ['node_modules', 'bundle/api/node_modules'];

// Where an application's Resources are, by its system, in electron-builder's appOutDir.
export const RESOURCES_OF = {
  darwin: (appOutDir, productName) =>
    join(appOutDir, `${productName}.app`, 'Contents', 'Resources'),
  linux: (appOutDir) => join(appOutDir, 'resources'),
};

// The binding a build of this system and architecture carries.
export function bindingOf(platform, arch) {
  const binding = KEYRING_BINDINGS[`${platform}-${arch}`];
  if (binding === undefined) {
    throw new Error(`No keychain module is known for ${platform}-${arch}`);
  }
  return binding;
}

// What package-lock.json says of a package installed at the root: its version, the tarball it is
// fetched from and that tarball's integrity.
export function lockedOf(lock, name) {
  const entry = lock.packages[`node_modules/${name}`];
  if (entry === undefined) {
    throw new Error(`${name} is not in package-lock.json`);
  }
  return { version: entry.version, resolved: entry.resolved, integrity: entry.integrity };
}

// A tarball's integrity in package-lock.json's words: its sha512, in base64.
export function integrityOf(bytes) {
  return `sha512-${createHash('sha512').update(bytes).digest('base64')}`;
}

// The folders of an application's Resources where the binding should be and its native module is not.
export function missingBindingsOf(resources, binding) {
  return BINDING_HOMES.map((home) => join(resources, 'app.asar.unpacked', home, binding)).filter(
    (dir) => !existsSync(dir) || !readdirSync(dir).some((name) => name.endsWith('.node')),
  );
}

// The check of one packed application: refused, naming what it lacks, when a home has no binding of
// its architecture.
export function assertBindingsOf({ platform, arch, appOutDir, productName }) {
  const binding = bindingOf(platform, arch);
  const missing = missingBindingsOf(RESOURCES_OF[platform](appOutDir, productName), binding);
  if (missing.length > 0) {
    throw new Error(
      `The ${platform}-${arch} application lacks ${binding}'s native module in ${missing.join(', ')}`,
    );
  }
}
