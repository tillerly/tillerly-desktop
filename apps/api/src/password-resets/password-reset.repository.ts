import type { NewPasswordReset, OpenPasswordReset } from './password-resets.interface';

// The resets waiting for their code (the one module that writes password_resets): one per
// person, a new one replacing it; an expired or spent one deleted at each write — no loop.
export abstract class PasswordResetRepository {
  // The resets past their 15 minutes, or spent: five codes typed.
  abstract deleteSpent(at: Date): Promise<void>;

  // The person's reset, made or replaced: a new code, no try.
  abstract save(reset: NewPasswordReset): Promise<void>;

  // One more code typed for the person, counted before it is checked, in one statement that locks the
  // row: the reset while it is open and under its tries; null for none, expired or spent.
  abstract attempt(userId: string, at: Date): Promise<OpenPasswordReset | null>;

  // Whether the reset's code is this one: 1 or 0.
  abstract countWithCode(id: string, codeHash: string): Promise<number>;

  // Deletes the reset whose code it is, in the transaction open: its count, 0 for a second use.
  abstract consume(id: string, codeHash: string): Promise<number>;
}
