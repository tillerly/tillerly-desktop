// The types of public-text.mjs, for the test that imports it in TypeScript.

export type PublicTextRule =
  'plan-id' | 'the-developer' | 'plan-file' | 'date' | 'private-word' | 'address';
export type FileKind = 'document' | 'script' | 'hash' | 'slash' | 'block' | 'markup' | 'data';

export interface PublicTextFinding {
  path: string;
  line: number;
  rule: PublicTextRule;
  excerpt: string;
}

export interface PublicTextContext {
  planIds: RegExp | null;
  privateHashes: ReadonlySet<string>;
}

export declare const PLAN_ID: 'plan-id';
export declare const THE_DEVELOPER: 'the-developer';
export declare const PLAN_FILE: 'plan-file';
export declare const DATE: 'date';
export declare const PRIVATE_WORD: 'private-word';
export declare const ADDRESS: 'address';
export declare const RULES: readonly PublicTextRule[];
export declare const PLANS: string;
export declare const PRIVATE_WORDS: string;
export declare const KEPT_PRIVATE: readonly string[];
export declare const NOT_PUBLIC: readonly string[];
export declare const WORDS_ONLY: readonly string[];

export declare function isRead(path: string): boolean;
export declare function sha256Of(word: string): string;
export declare function privateHashesOf(text: string): string[];
export declare function planIdsOf(planTexts: readonly string[]): string[];
export declare function contextOf(
  planIds: readonly string[],
  privateHashes: readonly string[],
): PublicTextContext;
export declare function kindOf(path: string): FileKind;
export declare function isAdmittedAddress(address: string): boolean;
export declare function findingsOf(
  path: string,
  text: string,
  context: PublicTextContext,
): PublicTextFinding[];
export declare function areaOf(path: string): string;
export declare function summaryOf(findings: readonly PublicTextFinding[]): string;
export declare function listOf(findings: readonly PublicTextFinding[]): string;
