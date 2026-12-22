import { describe, expect, test } from 'vitest';
import {
  APP_ID,
  DMG_NAME,
  electronDistOf,
  EXECUTABLE_NAME,
  LINK_SCHEME,
  packageConfigOf,
  releaseMissingOf,
  SAID,
  UPDATE_FEED,
} from '../../scripts/package-config.mjs';

// What npm run package hands electron-builder (D181): one installer
// for the platform and the architecture asked, signed only when the release's variables are there.

// The release variables a build may meet, by what they make of it.
type BuildEnvironment = 'none' | 'signed' | 'signedAndNotarized' | 'notarizedOnly';

const ENVIRONMENTS: Record<BuildEnvironment, Readonly<Record<string, string | undefined>>> = {
  none: {},
  signed: { CSC_NAME: 'Developer ID Application: Acme' },
  signedAndNotarized: {
    CSC_LINK: '/acme/certificate.p12',
    APPLE_API_KEY: '/acme/key.p8',
    APPLE_API_KEY_ID: 'ACME123',
    APPLE_API_ISSUER: 'acme-issuer',
  },
  notarizedOnly: {
    APPLE_API_KEY: '/acme/key.p8',
    APPLE_API_KEY_ID: 'ACME123',
    APPLE_API_ISSUER: 'acme-issuer',
  },
};

const DIST = '/acme/node_modules/electron/dist';

describe('Tillerly Desktop’s build', () => {
  test('Given macOS on Apple silicon, when the build is configured, then it makes one DMG for arm64 and the zip an update installs from, named app.tillerly.desktop', () => {
    const { config } = packageConfigOf('darwin', ['arm64'], ENVIRONMENTS.none, DIST);

    expect(config.appId).toBe(APP_ID);
    expect(APP_ID).toBe('app.tillerly.desktop');
    expect(config.mac.target).toEqual([
      { target: 'dmg', arch: ['arm64'] },
      { target: 'zip', arch: ['arm64'] },
    ]);
    expect(config.linux.target).toEqual([]);
    expect(config.electronDist).toBe(DIST);
  });

  test('Given macOS for both architectures, when the build is configured, then one build makes a DMG and a zip of each, so that one latest-mac.yml names them both', () => {
    const { config } = packageConfigOf('darwin', ['arm64', 'x64'], ENVIRONMENTS.none, undefined);

    expect(config.mac.target).toEqual([
      { target: 'dmg', arch: ['arm64', 'x64'] },
      { target: 'zip', arch: ['arm64', 'x64'] },
    ]);
  });

  test('Given either architecture, when the build is configured, then each DMG names its architecture — x64’s too, which electron-builder would leave out (D233)', () => {
    const { config } = packageConfigOf('darwin', ['arm64', 'x64'], ENVIRONMENTS.none, undefined);

    expect(config.dmg).toEqual({ title: 'Tillerly', artifactName: DMG_NAME });
    expect(DMG_NAME).toBe('${productName}-${version}-${arch}.${ext}');
  });

  test('Given the check of each application packed, when the build is configured, then electron-builder runs it after packing, before signing', () => {
    const check = (): void => undefined;

    const { config } = packageConfigOf('darwin', ['x64'], ENVIRONMENTS.none, DIST, check);

    expect(config.afterPack).toBe(check);
  });

  test('Given Linux on x64, when the build is configured, then it makes the AppImage alone, its binary named tillerly', () => {
    const { config } = packageConfigOf('linux', ['x64'], ENVIRONMENTS.none, DIST);

    expect(config.linux.target).toEqual([{ target: 'AppImage', arch: ['x64'] }]);
    expect(config.linux.executableName).toBe(EXECUTABLE_NAME);
    expect(config.mac.target).toEqual([]);
  });

  test('Given Windows, when the build is configured, then it is refused, Windows being deferred', () => {
    expect(() => packageConfigOf('win32', ['x64'], ENVIRONMENTS.none, DIST)).toThrow(
      'not on win32',
    );
  });

  test('Given any build, when it is configured, then it registers tillerly:// and names the feed tillerly/tillerly-desktop on GitHub', () => {
    const { config } = packageConfigOf('darwin', ['x64'], ENVIRONMENTS.none, DIST);

    expect(config.protocols).toEqual([{ name: 'Tillerly', schemes: [LINK_SCHEME] }]);
    expect(config.publish).toEqual([UPDATE_FEED]);
    expect(UPDATE_FEED).toEqual({
      provider: 'github',
      owner: 'tillerly',
      repo: 'tillerly-desktop',
    });
    expect(config.extraMetadata.main).toBe('bundle/desktop/main.js');
    expect(config.extraMetadata.desktopName).toBe('tillerly.desktop');
  });

  test('Given no signing variable, when the build is configured, then it is unsigned, never discovering an identity of the keychain, and says so', () => {
    const { config, said } = packageConfigOf('darwin', ['arm64'], ENVIRONMENTS.none, DIST);

    expect(config.mac.identity).toBeNull();
    expect(config.mac.notarize).toBe(false);
    expect(said).toEqual([SAID.unsigned]);
  });

  test('Given a certificate named, when the build is configured, then it signs, and does not notarize without the key', () => {
    const { config, said } = packageConfigOf('darwin', ['arm64'], ENVIRONMENTS.signed, DIST);

    expect(config.mac.identity).toBeUndefined();
    expect(config.mac.notarize).toBe(false);
    expect(said).toEqual([SAID.signed]);
  });

  test('Given a certificate and the App Store Connect key, when the build is configured, then it signs and notarizes', () => {
    const { config, said } = packageConfigOf(
      'darwin',
      ['arm64'],
      ENVIRONMENTS.signedAndNotarized,
      DIST,
    );

    expect(config.mac.notarize).toBe(true);
    expect(said).toEqual([SAID.signed, SAID.notarized]);
  });

  test('Given the key but no certificate, when the build is configured, then nothing unsigned is sent to be notarized', () => {
    const { config, said } = packageConfigOf('darwin', ['arm64'], ENVIRONMENTS.notarizedOnly, DIST);

    expect(config.mac.identity).toBeNull();
    expect(config.mac.notarize).toBe(false);
    expect(said).toEqual([SAID.unsigned]);
  });

  test('Given any build, when it is configured, then the keychain’s native module is unpacked for the API and for the application’s main process, which reads the local secret with it', () => {
    const { config } = packageConfigOf('darwin', ['arm64'], ENVIRONMENTS.none, DIST);

    expect(config.asarUnpack).toEqual(
      expect.arrayContaining([
        'bundle/api/node_modules/**/*.node',
        'node_modules/@napi-rs/**/*.node',
      ]),
    );
  });

  test('Given a release on macOS, when what it lacks is read, then it is nothing once signed and notarized, else the certificate and each part of the key missing, by name (D233)', () => {
    expect(releaseMissingOf('darwin', ENVIRONMENTS.signedAndNotarized)).toEqual([]);
    expect(releaseMissingOf('darwin', ENVIRONMENTS.none)).toEqual([
      'CSC_LINK or CSC_NAME',
      'APPLE_API_KEY',
      'APPLE_API_KEY_ID',
      'APPLE_API_ISSUER',
    ]);
    expect(releaseMissingOf('darwin', ENVIRONMENTS.signed)).toEqual([
      'APPLE_API_KEY',
      'APPLE_API_KEY_ID',
      'APPLE_API_ISSUER',
    ]);
    expect(releaseMissingOf('darwin', ENVIRONMENTS.notarizedOnly)).toEqual([
      'CSC_LINK or CSC_NAME',
    ]);
    expect(releaseMissingOf('darwin', { CSC_LINK: '', APPLE_API_KEY_ID: 'ACME123' })).toEqual([
      'CSC_LINK or CSC_NAME',
      'APPLE_API_KEY',
      'APPLE_API_ISSUER',
    ]);
  });

  test('Given a release on Linux, when what it lacks is read, then it is nothing: the AppImage is not signed; Windows is refused', () => {
    expect(releaseMissingOf('linux', ENVIRONMENTS.none)).toEqual([]);
    expect(() => releaseMissingOf('win32', ENVIRONMENTS.none)).toThrow('not on win32');
  });

  test('Given the build of this machine’s architecture alone, when Electron’s distribution is chosen, then the one npm installed is given only once it was downloaded — Electron downloads it at its first use, after a bare npm ci it is not there —, else electron-builder downloads it; another architecture never gets it', () => {
    const installed = '/repo/node_modules/electron/dist';

    expect(electronDistOf(['x64'], 'x64', installed, true)).toBe(installed);
    expect(electronDistOf(['x64'], 'x64', installed, false)).toBeUndefined();
    expect(electronDistOf(['arm64', 'x64'], 'arm64', installed, true)).toBeUndefined();
    expect(electronDistOf(['x64'], 'arm64', installed, true)).toBeUndefined();
  });
});
