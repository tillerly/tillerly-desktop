// The types of native-bindings.mjs, for the test that imports it in TypeScript.

export declare const KEYRING_BINDINGS: Record<string, string>;
export declare const BINDING_HOMES: string[];

export interface LockedPackage {
  version: string;
  resolved: string;
  integrity: string;
}

export interface PackedApplication {
  platform: string;
  arch: string;
  appOutDir: string;
  productName: string;
}

export declare function bindingOf(platform: string, arch: string): string;

export declare function lockedOf(
  lock: { packages: Record<string, { version: string; resolved: string; integrity: string }> },
  name: string,
): LockedPackage;

export declare function integrityOf(bytes: Uint8Array): string;

export declare function missingBindingsOf(resources: string, binding: string): string[];

export declare function assertBindingsOf(application: PackedApplication): void;
