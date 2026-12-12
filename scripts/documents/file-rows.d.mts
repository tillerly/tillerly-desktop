// The types of file-rows.mjs, for the test that imports it in TypeScript.

export type FileRow = { row: string } | { missing: string };

export declare const NO_COMMENT: string;
export declare const NO_OPENING_COMMENT: string;
export declare const cellOf: (text: string) => string;
export declare const isScript: (path: string) => boolean;
export declare const rowOf: (path: string, readText: () => string) => FileRow;
