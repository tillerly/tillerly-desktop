import type { SignInKind } from '@tillerly/contracts/sign-ins/sign-ins.types';

// A sign-in the fake began: whose, by which way, and the device's name a desktop gave.
export interface FakeSignIn {
  userId: string;
  kind: SignInKind;
  deviceName: string | null;
}

// What a request carries to say who it is: its sign-in cookie's token and its bearer's, each or none.
export interface PresentedTokens {
  cookie: string | null;
  bearer: string | null;
}

// What the fake reads of a Runner's bearer before it admits it: whether its Runner was revoked or
// replaced, and whether a Runner is paired with it.
export interface RunnerTokenFacts {
  revoked: boolean;
  paired: boolean;
}

// One rule of a Runner's admission (RUNNER_TOKEN_RULES): when it holds, and its refusal when not.
export interface RunnerTokenRule {
  holds(facts: RunnerTokenFacts): boolean;
  code: string;
  message: string;
}
