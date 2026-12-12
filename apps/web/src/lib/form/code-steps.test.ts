import { describe, expect, test } from 'vitest';
import { codeStepAfter, CODE_STEPS_START, codeDigitsOf } from './code-steps';

// The two steps of a page that sends a code by email: the code sent, the page asks for it; a new
// code keeps it there, another email goes back; a code typed with spaces or letters kept as its
// digits, at most the code's length.
describe('the two steps of a code sent by email', () => {
  test('Given the first step, when the code is sent, then the page asks for it', () => {
    expect(CODE_STEPS_START).toBe('email');
    expect(codeStepAfter('email', 'sent')).toBe('code');
  });

  test('Given the code’s step, when a new code is sent, then it stays there; when another email is chosen, then it goes back', () => {
    expect(codeStepAfter('code', 'sent')).toBe('code');
    expect(codeStepAfter('code', 'anotherEmail')).toBe('email');
  });

  test('Given a code typed with spaces or letters, when it is kept, then only its digits, at most the code’s length', () => {
    expect(codeDigitsOf('48 29a13')).toBe('482913');
    expect(codeDigitsOf('48291345')).toBe('482913');
  });
});
