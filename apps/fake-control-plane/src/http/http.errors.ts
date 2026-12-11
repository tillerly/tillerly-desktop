import type { RefusalDetail, RequestIssue } from './http.interface';

// A refusal of the fake, answered as the API answers one: { code, message, issues? } with its status,
// and what a refusal says beside them (the machine of RUNNER_ON_ANOTHER_MACHINE). The fake
// refuses only what the schemas, the sign-in and the ids of its world refuse (D172): no rule of the
// domain.
export class FakeRefusal extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly issues: RequestIssue[] | null = null,
    readonly details: readonly RefusalDetail[] = [],
  ) {
    super(message);
    this.name = 'FakeRefusal';
  }
}

// An answer of the fake its own schema refuses: the fake's mistake, answered 500 and said whole, so
// that it fails at once where it was made.
export class FakeAnswerInvalid extends Error {
  constructor(door: string, issues: string) {
    super(`The fake's answer to ${door} does not parse by its schema:\n${issues}`);
    this.name = 'FakeAnswerInvalid';
  }
}
