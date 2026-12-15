// The types of contracts.mjs, for the tests that import it in TypeScript.

// The kinds of file a contract is, by its suffix.
export declare const CONTRACT_FILE: RegExp;

// Where the seeds are read: the published closure's (the dashboard and the end-to-end tests), and the
// check's (the control panel's too, never published).
export declare const PUBLISHED_SEED_FOLDERS: string[];
export declare const CHECKED_SEED_FOLDERS: string[];

// An import of the contracts: the file that makes it and the module it names.
export interface ContractsSeed {
  from: string;
  specifier: string;
}

// A closure: its files, the protocol's paths it imports, and every refusal.
export interface ContractsClosure {
  files: string[];
  protocol: string[];
  refusals: string[];
}

// Every import of the contracts by the files under some folders.
export declare const seedsUnder: (folders: string[]) => ContractsSeed[];

// The closure of some seeds.
export declare const closureOf: (seeds: ContractsSeed[]) => ContractsClosure;

// The closure of what the files under some folders import of the API.
export declare const contractsClosure: (folders: string[]) => ContractsClosure;

// The files of a closure that are the platform's: one refusal per signal a file holds.
export declare const platformRefusalsOf: (files: string[]) => string[];

// What the check refuses of the contracts: what is no contract, and the platform's files published.
export declare const contractRefusalsOf: (
  checked: ContractsClosure,
  published: ContractsClosure,
) => string[];
