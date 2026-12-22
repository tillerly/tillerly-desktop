// The types of package-config.mjs, for the test that imports it in TypeScript.

export declare const APP_ID: string;
export declare const PRODUCT_NAME: string;
export declare const EXECUTABLE_NAME: string;
export declare const DESKTOP_NAME: string;
export declare const LINK_SCHEME: string;
export declare const OUTPUT_DIR: string;
export declare const STAGE_DIR: string;
export declare const EXTRA_RESOURCES: { from: string; to: string }[];
export declare const ASAR_UNPACKED: string[];
export declare const FILES: string[];
export declare const UPDATE_FEED: { provider: string; owner: string; repo: string };
export declare const SIGNING_VARIABLES: readonly string[];
export declare const NOTARIZING_VARIABLES: readonly string[];
export declare const DMG_NAME: string;
export declare const SAID: { signed: string; unsigned: string; notarized: string };

export interface BuilderTarget {
  target: string;
  arch: string[];
}

export interface AfterPackContext {
  appOutDir: string;
  electronPlatformName: string;
  arch: number;
}

export interface PackageConfig {
  appId: string;
  productName: string;
  files: string[];
  extraResources: { from: string; to: string }[];
  asarUnpack: string[];
  extraMetadata: { main: string; desktopName: string };
  electronDist: string | undefined;
  afterPack: ((context: AfterPackContext) => void) | undefined;
  protocols: { name: string; schemes: string[] }[];
  publish: { provider: string; owner: string; repo: string }[];
  mac: { target: BuilderTarget[]; identity: null | undefined; notarize: boolean };
  linux: { target: BuilderTarget[]; executableName: string };
  dmg: { title: string; artifactName: string };
}

export declare function packageConfigOf(
  platform: string,
  archs: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  electronDist: string | undefined,
  afterPack?: (context: AfterPackContext) => void,
): { config: PackageConfig; said: string[] };

export declare function releaseMissingOf(
  platform: string,
  env: Readonly<Record<string, string | undefined>>,
): string[];

export declare function electronDistOf(
  archs: readonly string[],
  machineArch: string,
  installed: string,
  isThere: boolean,
): string | undefined;
