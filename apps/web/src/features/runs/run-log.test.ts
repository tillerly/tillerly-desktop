import { describe, expect, test } from 'vitest';
import { lastSeqOf, logGoneOf, LOG_PAGE_SIZE, logTime, readLinesAfter } from './run-log';
import type { RunLogView } from '@tillerly/contracts/runs/views/views.types';

// The log's rules: read page after page from the last line held until a page is not full, only the
// lines after the last one asked again; where the next lines start; a line's time; whether a log is
// gone and why — the organization's log retention or its triage's removal (D119).
const lineAt = (seq: number): RunLogView => ({
  seq,
  at: '2026-10-01T12:05:07.000Z',
  kind: 'tool',
  nested: false,
  message: `Bash: npm test -- --run src/checkout/installments.test.ts (${seq})`,
  detail: null,
});

// A log of `total` lines as the API answers it: at most LOG_PAGE_SIZE lines after a sequence number.
const logOf = (total: number) => {
  const asked: number[] = [];
  const readPage = async (afterSeq: number): Promise<RunLogView[]> => {
    asked.push(afterSeq);
    return Array.from(
      { length: Math.max(0, Math.min(LOG_PAGE_SIZE, total - afterSeq)) },
      (_, index) => lineAt(afterSeq + index + 1),
    );
  };
  return { asked, readPage };
};

describe('readLinesAfter', () => {
  test('Given a log longer than a page and nothing read, when it is read, then it is asked page after page until a page is not full', async () => {
    // given
    const log = logOf(2 * LOG_PAGE_SIZE + 500);

    // when
    const lines = await readLinesAfter({ lines: [], readPage: log.readPage });

    // then
    expect(log.asked).toEqual([0, LOG_PAGE_SIZE, 2 * LOG_PAGE_SIZE]);
    expect(lines.map((line) => line.seq)).toEqual(
      Array.from({ length: 2 * LOG_PAGE_SIZE + 500 }, (_, index) => index + 1),
    );
  });

  test('Given lines already read, when the log is read again, then only the lines after the last one are asked and appended', async () => {
    const log = logOf(45);
    const read = [lineAt(1), lineAt(2), lineAt(42)];

    const lines = await readLinesAfter({ lines: read, readPage: log.readPage });

    expect(log.asked).toEqual([42]);
    expect(lines.map((line) => line.seq)).toEqual([1, 2, 42, 43, 44, 45]);
  });

  test('Given a log of exactly one page, when it is read, then one more request finds that nothing follows', async () => {
    const log = logOf(LOG_PAGE_SIZE);

    const lines = await readLinesAfter({ lines: [], readPage: log.readPage });

    expect(log.asked).toEqual([0, LOG_PAGE_SIZE]);
    expect(lines).toHaveLength(LOG_PAGE_SIZE);
  });
});

describe('lastSeqOf', () => {
  test('Given no line, when the next lines are asked, then they are asked after 0', () => {
    expect(lastSeqOf([])).toBe(0);
  });
});

describe('logTime', () => {
  test('Given an instant, when its line is shown, then it reads as hours, minutes and seconds in the local time', () => {
    // Europe/Rome, pinned by the test setup: UTC+2 in October.
    expect(logTime('2026-10-01T12:05:07.000Z')).toBe('14:05:07');
  });
});

describe('Whether a session’s log is gone, and why (D119)', () => {
  test('Given a log still there, then it is not gone', () => {
    expect(logGoneOf({ logRemovedAt: null, removedAt: null })).toBeNull();
  });

  test("Given a log deleted with the session still shown, then the organization's log retention took it", () => {
    expect(logGoneOf({ logRemovedAt: '2026-11-28T10:00:00.000Z', removedAt: null })).toBe(
      'expired',
    );
  });

  test('Given a log deleted with its triage, then the removal from the Triage page took it', () => {
    const at = '2026-11-28T10:00:00.000Z';
    expect(logGoneOf({ logRemovedAt: at, removedAt: at })).toBe('removed');
  });
});
