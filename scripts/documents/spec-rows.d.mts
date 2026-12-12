// The types of spec-rows.mjs, for the test that imports it in TypeScript.

export interface DescribeRow {
  title: string;
  tests: number;
}

export interface SpecRow {
  lead: string;
  describes: DescribeRow[];
  tests: number;
}

export declare const TEST_FILE: RegExp;
export declare const NO_LEAD: string;
export declare const specOf: (path: string, text: string) => SpecRow;
