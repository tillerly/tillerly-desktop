import type { NewOneTimeCode, OpenOneTimeCode } from './one-time-codes.interface';
import type { OneTimeCodePurpose } from './one-time-codes.types';

// The codes waiting to be typed back (the one module that writes one_time_codes, D189): one per purpose
// and email, a new one replacing it; an expired or spent one deleted at each write — no loop.
export abstract class OneTimeCodeRepository {
  // The codes past their 15 minutes, or spent: five typed.
  abstract deleteSpent(at: Date): Promise<void>;

  // The code of its purpose and email, made or replaced: a new code, no try.
  abstract save(code: NewOneTimeCode): Promise<void>;

  // One more code typed for the purpose and email, counted before it is checked, in one statement that
  // locks the row: the code while it is open and under its tries; null for none, expired or spent.
  abstract attempt(
    purpose: OneTimeCodePurpose,
    email: string,
    at: Date,
  ): Promise<OpenOneTimeCode | null>;

  // Whether the row's code is this one: 1 or 0.
  abstract countWithCode(id: string, codeHash: string): Promise<number>;

  // Deletes the row whose code it is, in the transaction open: its count, 0 for a second use.
  abstract consume(id: string, codeHash: string): Promise<number>;
}
