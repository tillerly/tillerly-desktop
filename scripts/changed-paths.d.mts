// The types of changed-paths.mjs, for the test that imports it in TypeScript.

export declare const CHANGES_BASE: string;

export declare function changedPathsOf(checkout: string, base: string | undefined): string[];
export declare function changedPathsFrom(
  checkout: string,
  env: Readonly<Record<string, string | undefined>>,
): string[];
export declare function contentBeforeOf(
  checkout: string,
  path: string,
  base: string | undefined,
): string | null;
export declare function contentBeforeFrom(
  checkout: string,
  path: string,
  env: Readonly<Record<string, string | undefined>>,
): string | null;
