// The types of dco.mjs, for the test that imports it in TypeScript.

export interface Commit {
  hash: string;
  name: string;
  email: string;
  message: string;
}

export interface SignOff {
  name: string;
  email: string;
}

export declare const FIELD: string;
export declare const RECORD: string;
export declare const LOG_FORMAT: string;

export declare function commitsOf(log: string): Commit[];
export declare function signOffsOf(message: string): SignOff[];
export declare function refusalOf(commit: Commit): string | null;
export declare function dcoReportOf(commits: Commit[], base: string): string | null;
