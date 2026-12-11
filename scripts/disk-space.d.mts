// The types of disk-space.mjs, for the test that imports it in TypeScript.

export declare const GIGABYTE: number;
export declare const MIN_FREE_BYTES: number;
export declare const SKIP_DISK_CHECK: string;
export declare const SKIP_VALUE: string;

export declare function freeBytesAt(path: string): number;
export declare function gigabytesOf(bytes: number): string;
export declare function diskRefusalOf(
  freeBytes: number,
  env: Readonly<Record<string, string | undefined>>,
): string | null;
