// The types of version-bumps.mjs, for the test that imports it in TypeScript.

export declare function versionsLeftBy(before: string | null, after: string): string[] | null;
export declare function namesOneOf(text: string, versions: readonly string[]): boolean;
