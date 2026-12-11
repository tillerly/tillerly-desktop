import type { NewRegistration, OpenRegistration } from './registrations.interface';

// The registrations waiting for their code (the one module that writes registrations): one per
// email, a new one replacing it; an expired or spent one deleted at each write — no loop.
export abstract class RegistrationRepository {
  // The registrations past their 15 minutes, or spent: five codes typed.
  abstract deleteSpent(at: Date): Promise<void>;

  // The registration of its email, made or replaced: a new code, no try.
  abstract save(registration: NewRegistration): Promise<void>;

  // One more code typed for the email, counted before it is checked, in one statement that locks the
  // row: the registration while it is open and under its tries; null for none, expired or spent.
  abstract attempt(email: string, at: Date): Promise<OpenRegistration | null>;

  // Whether the registration's code is this one: 1 or 0.
  abstract countWithCode(id: string, codeHash: string): Promise<number>;

  // Deletes the registration whose code it is, in the transaction open: its count, 0 for a second use.
  abstract consume(id: string, codeHash: string): Promise<number>;
}
