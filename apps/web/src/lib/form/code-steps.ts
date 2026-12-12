import { MINUTE_MS } from '@tillerly/contracts/common/common.constants';
import {
  ONE_TIME_CODE_DIGITS,
  ONE_TIME_CODE_TTL_MS,
} from '@tillerly/contracts/one-time-codes/one-time-codes.constants';

// A page that sends a code to an email, then asks for it: two steps of one page, its email
// first, then its code. A state machine: what moves between them, and nothing else.
export type CodeStep = 'email' | 'code';

export type CodeStepEvent = 'sent' | 'anotherEmail';

export const CODE_STEPS_START: CodeStep = 'email';

const CODE_STEPS: Record<CodeStep, Record<CodeStepEvent, CodeStep>> = {
  // The email sent: the code is asked for.
  email: { sent: 'code', anotherEmail: 'email' },
  // A new code sent stays on the code; another email goes back to the first step.
  code: { sent: 'code', anotherEmail: 'email' },
};

export const codeStepAfter = (step: CodeStep, event: CodeStepEvent): CodeStep =>
  CODE_STEPS[step][event];

// The code's length and life, the API's: said on the page, never restated.
export const CODE_DIGITS = ONE_TIME_CODE_DIGITS;

export const CODE_MINUTES = Math.round(ONE_TIME_CODE_TTL_MS / MINUTE_MS);

const NOT_A_DIGIT = /\D/g;

// A code as it is kept while typed: its digits only, at most the code's length — a pasted code with a
// space in it still works.
export const codeDigitsOf = (typed: string): string =>
  typed.replace(NOT_A_DIGIT, '').slice(0, CODE_DIGITS);
