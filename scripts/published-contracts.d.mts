// The types of published-contracts.mjs, for the tests that import it in TypeScript.

// Every published version of Tillerly Desktop, by its tag `desktop-v*`.
export declare const publishedDesktops: () => string[];

// A version's contracts taken out of its tag into <folder>/<tag>: the path of its table of answers,
// or null for a version older than the table.
export declare const answersFileOf: (tag: string, folder: string) => string | null;

// A version's table of answers, its contracts already taken out into <folder>/<tag>: the path, or null.
export declare const answersPathOf: (tag: string, folder: string) => string | null;
