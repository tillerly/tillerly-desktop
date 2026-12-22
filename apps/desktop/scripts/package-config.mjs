// What `npm run package` hands electron-builder (D181): Tillerly Desktop
// for the system and the architecture it runs on — a DMG on macOS, an AppImage on Linux —,
// signed and notarized only when the release's variables are there, and said unsigned otherwise. The
// GitHub Actions workflow runs the same script on each architecture's runner. Nothing is published
// from here: the build is told `publish: never`, the feed it names is only written into the
// application (app-update.yml) for electron-updater to read.
//
// The application's identifier and the name it carries.
export const APP_ID = 'app.tillerly.desktop';
export const PRODUCT_NAME = 'Tillerly';

// Linux's executable, and so the AppImage's binary and its desktop entry's Exec.
export const EXECUTABLE_NAME = 'tillerly';

// The desktop entry's name on Linux, which Electron's handler of the scheme names, and the one
// the application writes in the person's applications' menu.
export const DESKTOP_NAME = 'tillerly.desktop';

// The scheme of a link from outside (D180), registered by the build.
export const LINK_SCHEME = 'tillerly';

// The feed of the updates: the public repository's GitHub Releases.
export const UPDATE_FEED = { provider: 'github', owner: 'tillerly', repo: 'tillerly-desktop' };

// Where the installers land, inside the package and ignored by git.
export const OUTPUT_DIR = 'release';

// Where package.mjs stages what is carried outside the archive by architecture (D184):
// stage/<os>-<arch>/postgres and stage/<os>-<arch>/prisma, ignored by git; electron-builder copies the
// architecture's own into Resources, where the API's service finds them (api-service.constants.ts).
export const STAGE_DIR = 'stage';
export const EXTRA_RESOURCES = [
  { from: `${STAGE_DIR}/\${os}-\${arch}/postgres`, to: 'postgres' },
  { from: `${STAGE_DIR}/\${os}-\${arch}/prisma`, to: 'prisma' },
];

// What leaves the archive unpacked beside it: the API's schema, migrations and Prisma's
// configuration, which the schema engine — a binary, no Node — reads from the disk, and the native
// modules of the API's dependencies (@napi-rs/keyring), which Node loads from a file — and the
// application's own: the main process reads the local secret with the same module.
export const ASAR_UNPACKED = [
  'bundle/api/prisma/**',
  'bundle/api/node_modules/**/*.node',
  'node_modules/@napi-rs/**/*.node',
];

// What the archive never holds: PostgreSQL's packages, optional dependencies of this package that
// package.mjs stages, pruned, outside it.
export const FILES = ['bundle/**/*', 'package.json', '!node_modules/@embedded-postgres/**'];

// The variables that sign a macOS build: a certificate's file or its name in the keychain.
export const SIGNING_VARIABLES = ['CSC_LINK', 'CSC_NAME'];

// The variables that notarize one: an App Store Connect API key, all three.
export const NOTARIZING_VARIABLES = ['APPLE_API_KEY', 'APPLE_API_KEY_ID', 'APPLE_API_ISSUER'];

// The DMG's name, its architecture's in it whatever it is: electron-builder's own leaves x64's
// out, and the Intel build, named Tillerly-<version>.dmg, looked like the one to take (D233).
// electron-builder fills the macros, not JavaScript.
export const DMG_NAME = '${productName}-${version}-${arch}.${ext}';

// What the build says of its signature.
export const SAID = {
  signed: 'Signed with the identity the release variables name.',
  unsigned:
    'Unsigned: no CSC_LINK nor CSC_NAME is set. It runs on this machine, not on another one, and it cannot update itself.',
  notarized: 'Notarized with the App Store Connect key the release variables name.',
};

// The targets by platform, for the architectures asked: on macOS a DMG per architecture,
// and the zip electron-updater installs an update from — it never reads a DMG —, both architectures
// built at once so that one latest-mac.yml names them both; on Linux the AppImage.
const TARGETS = {
  darwin: (archs) => ({
    mac: [
      { target: 'dmg', arch: archs },
      { target: 'zip', arch: archs },
    ],
    linux: [],
  }),
  linux: (archs) => ({ mac: [], linux: [{ target: 'AppImage', arch: archs }] }),
};

// What a signature makes of a macOS build: its identity — none, never one the keychain merely holds —,
// and what the build says.
const SIGNATURES = {
  true: { identity: undefined, said: [SAID.signed] },
  false: { identity: null, said: [SAID.unsigned] },
};
const NOTARIZATIONS = { true: [SAID.notarized], false: [] };

const allSet = (names, env) => names.every((name) => (env[name] ?? '') !== '');

const anySet = (names, env) => names.some((name) => (env[name] ?? '') !== '');

// Electron's distribution electron-builder is given: the one npm installed beside the Runner when the
// build is of this machine's architecture alone and it is there — no second download —, else none,
// and electron-builder downloads it. Electron downloads its binary at its first use, not at install:
// after a bare `npm ci` (a release's runner) the folder is not there yet.
export function electronDistOf(archs, machineArch, installed, isThere) {
  return archs.length === 1 && archs[0] === machineArch && isThere ? installed : undefined;
}

// What a release of each platform needs and the build was not given (`npm run package -- --release`,
// D233): on macOS, signed — a certificate, by its file or its name — and notarized — the three
// parts of the App Store Connect key —, else every person's Mac refuses it as damaged; on Linux,
// nothing yet. Each missing variable named, never its value.
const missingCertificateOf = (env) =>
  anySet(SIGNING_VARIABLES, env) ? [] : [SIGNING_VARIABLES.join(' or ')];

const missingKeyOf = (env) => NOTARIZING_VARIABLES.filter((name) => (env[name] ?? '') === '');

const RELEASE_NEEDS = {
  darwin: (env) => missingCertificateOf(env).concat(missingKeyOf(env)),
  linux: () => [],
};

export function releaseMissingOf(platform, env) {
  const needs = RELEASE_NEEDS[platform];
  if (needs === undefined) {
    throw new Error(`Tillerly Desktop is built on macOS and Linux, not on ${platform}`);
  }
  return needs(env);
}

// The configuration for one platform and its architectures, and what the build says of its signature.
// `afterPack` checks each application packed, before it is signed (native-bindings.mjs).
export function packageConfigOf(platform, archs, env, electronDist, afterPack) {
  const target = TARGETS[platform];
  if (target === undefined) {
    throw new Error(`Tillerly Desktop is built on macOS and Linux, not on ${platform}`);
  }
  const signed = anySet(SIGNING_VARIABLES, env);
  const notarized = signed && allSet(NOTARIZING_VARIABLES, env);
  const targets = target(archs);
  const signature = SIGNATURES[String(signed)];
  return {
    config: {
      appId: APP_ID,
      productName: PRODUCT_NAME,
      directories: { output: OUTPUT_DIR, buildResources: 'assets' },
      files: FILES,
      extraResources: EXTRA_RESOURCES,
      asarUnpack: ASAR_UNPACKED,
      extraMetadata: { main: 'bundle/desktop/main.js', desktopName: DESKTOP_NAME },
      electronDist,
      npmRebuild: false,
      afterPack,
      protocols: [{ name: PRODUCT_NAME, schemes: [LINK_SCHEME] }],
      publish: [UPDATE_FEED],
      mac: {
        target: targets.mac,
        category: 'public.app-category.developer-tools',
        icon: 'assets/icon.icns',
        hardenedRuntime: true,
        identity: signature.identity,
        notarize: notarized,
      },
      dmg: { title: PRODUCT_NAME, artifactName: DMG_NAME },
      linux: {
        target: targets.linux,
        category: 'Development',
        icon: 'assets/icon.png',
        executableName: EXECUTABLE_NAME,
      },
    },
    said: signature.said.concat(NOTARIZATIONS[String(notarized)]),
  };
}
