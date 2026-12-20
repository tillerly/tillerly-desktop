import { describe, expect, test } from 'vitest';
import { harnessView } from '@/app/settings/settings-fixtures';
import { askNoteIn, listAnswerOf } from './runner-answer';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// The Runner's answer on the Harness page: the list awaits one while any harness does
// (`listAnswerOf`), and the note under Check and Refresh says why a Runner cannot be asked before
// whether it answered (`askNoteIn`), in the words of where the dashboard runs.
const waitingHarness = (): HarnessView => harnessView({ answer: 'waiting' });

describe("listAnswerOf: the harnesses' answer", () => {
  test('Given the harnesses, when any awaits an answer, then the list does', () => {
    expect(listAnswerOf([harnessView(), waitingHarness()])).toBe('waiting');
    expect(listAnswerOf([harnessView()])).toBe('none');
    expect(listAnswerOf(undefined)).toBe('none');
  });
});

describe('the Runner asked from the Harness page', () => {
  test('Given a Runner that cannot be asked, when the note is chosen, then it says why, before whether it answered; one that can says only that it did not answer', () => {
    const askNoteOf = askNoteIn('browser');
    expect(askNoteOf('offline', 'silent')).toBe('runner.offline');
    expect(askNoteOf('none', 'none')).toBe('runner.none');
    expect(askNoteOf('connecting', 'none')).toBe('runner.connecting');
    expect(askNoteOf('online', 'silent')).toBe('runner.silent');
    expect(askNoteOf('unknown', 'waiting')).toBeNull();
  });

  test('Given Tillerly Desktop, which runs on the machine, when the machine is not connected or still connecting, then the note says Tillerly gets it ready by itself, never to open Tillerly Desktop nor that it is online; the other notes are the same as in a browser', () => {
    const askNoteOf = askNoteIn('desktop');
    expect(askNoteOf('offline', 'silent')).toBe('runner.notReadyHere');
    expect(askNoteOf('none', 'none')).toBe('runner.none');
    expect(askNoteOf('connecting', 'none')).toBe('runner.notReadyHere');
    expect(askNoteOf('online', 'silent')).toBe('runner.silent');
  });
});
