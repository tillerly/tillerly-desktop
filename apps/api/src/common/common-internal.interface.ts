// What the server's own code reads alone, never the dashboard: interfaces that carry a type of
// Node's (Buffer), which a contract may not need to typecheck (D177). They stay out of
// common.interface.ts, which @tillerly/contracts exports.

export interface SealInput {
  key: Buffer;
  plaintext: string;
}

export interface OpenInput {
  key: Buffer;
  value: string;
}
