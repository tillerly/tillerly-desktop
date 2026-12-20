import { describe, expect, test } from 'vitest';
import {
  listingLanded,
  scanNoteIn,
  scanSummary,
  shownFindingOf,
  skippedCountOf,
} from './scan-summary';
import type { ScanView } from '@tillerly/contracts/projects/projects.types';

// What the page says of a listing of the folder: its sentence, with the repositories gone only when
// there are some, and the clones not listed (D48); the note on the Runner — why it cannot be asked,
// else that it did not answer —; when a listing landed, never at the first read nor when the API
// restarted; the last listing not said as the answer to a new one.
describe('scanSummary', () => {
  test('Given no repository left the folder, when the listing is summed up, then the sentence does not mention missing ones', () => {
    expect(
      scanSummary({ root: '/Users/you/projects', found: 12, added: 2, missing: 0, skipped: 0 }),
    ).toEqual({
      key: 'scan.found',
      values: { count: 12, root: '/Users/you/projects', added: 2, missing: 0 },
    });
  });

  test('Given repositories that left the folder, when the listing is summed up, then the sentence names how many', () => {
    expect(
      scanSummary({ root: '/Users/you/projects', found: 12, added: 0, missing: 1, skipped: 0 }).key,
    ).toBe('scan.foundWithMissing');
  });

  test('Given repositories found and not listed, when the listing is summed up, then a second sentence says how many and why; none, no sentence (D48)', () => {
    // A listing of twelve repositories, the ones not listed given.
    const resultOf = (skipped: number) => ({
      root: '/Users/you/projects',
      found: 12,
      added: 0,
      missing: 0,
      skipped,
    });
    expect(skippedCountOf(resultOf(3))).toBe(3);
    expect(skippedCountOf(resultOf(0))).toBeNull();
  });
});

describe('the listing of the folder by the member’s Runner', () => {
  test('Given a Runner that cannot be asked, when the note is chosen, then it says why, before whether it answered; one that can says only that it did not answer', () => {
    const scanNoteOf = scanNoteIn('browser');
    expect(scanNoteOf('offline', 'silent')).toBe('scan.runner.offline');
    expect(scanNoteOf('none', 'none')).toBe('scan.runner.none');
    expect(scanNoteOf('connecting', 'none')).toBe('scan.runner.connecting');
    expect(scanNoteOf('online', 'silent')).toBe('scan.runner.silent');
    expect(scanNoteOf('unknown', 'waiting')).toBeNull();
  });

  test('Given Tillerly Desktop, which runs on the machine, when the machine is not connected or still connecting, then the note says Tillerly gets it ready by itself, never to open Tillerly Desktop nor that it is online; the other notes are the same as in a browser', () => {
    const scanNoteOf = scanNoteIn('desktop');
    expect(scanNoteOf('offline', 'silent')).toBe('scan.runner.notReadyHere');
    expect(scanNoteOf('none', 'none')).toBe('scan.runner.none');
    expect(scanNoteOf('connecting', 'none')).toBe('scan.runner.notReadyHere');
    expect(scanNoteOf('online', 'silent')).toBe('scan.runner.silent');
  });

  test('Given the listing read before, when a later read says another answer arrived, then it landed; the first read, or the same answer, did not', () => {
    expect(listingLanded(null, '2026-10-19T10:00:00.000Z')).toBe(true);
    expect(listingLanded('2026-10-19T10:00:00.000Z', '2026-10-19T10:01:00.000Z')).toBe(true);
    expect(listingLanded(undefined, '2026-10-19T10:00:00.000Z')).toBe(false);
    expect(listingLanded('2026-10-19T10:00:00.000Z', '2026-10-19T10:00:00.000Z')).toBe(false);
    expect(listingLanded(null, null)).toBe(false);
  });

  test('Given an answer read before, when the API no longer has one (it restarted), then no listing landed', () => {
    expect(listingLanded('2026-10-19T10:00:00.000Z', null)).toBe(false);
  });

  test('Given the last listing, when a new one is awaited or went unanswered, then what the last one came to is not said as its answer', () => {
    // The last listing, a failure, with the answer given.
    const viewOf = (answer: ScanView['answer']): ScanView => ({
      answer,
      answeredAt: '2026-10-19T10:00:00.000Z',
      result: null,
      failure: '/Users/you/projets is not a folder',
    });
    expect(shownFindingOf(viewOf('none'))).toEqual({
      result: null,
      failure: '/Users/you/projets is not a folder',
    });
    expect(shownFindingOf(viewOf('waiting'))).toEqual({ result: null, failure: null });
    expect(shownFindingOf(viewOf('silent'))).toEqual({ result: null, failure: null });
    expect(shownFindingOf(undefined)).toEqual({ result: null, failure: null });
  });
});
