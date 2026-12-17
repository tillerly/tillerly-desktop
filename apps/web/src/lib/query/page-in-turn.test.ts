import { describe, expect, test } from 'vitest';
import { pageInTurn } from './page-in-turn';

// `pageInTurn`: a page read at its cursor; none once the list was stopped, whose signal it reads.
describe('pageInTurn', () => {
  const asked: string[] = [];
  const read = pageInTurn((cursor: string) => {
    asked.push(cursor);
    return Promise.resolve(`page at ${cursor}`);
  });

  test('Given a list being read, when a page is asked, then it is read at its cursor', async () => {
    await expect(read({ pageParam: 'c1', signal: new AbortController().signal })).resolves.toBe(
      'page at c1',
    );
  });

  test('Given a list stopped, when its next page is asked, then nothing is read', () => {
    expect(() => read({ pageParam: 'c2', signal: AbortSignal.abort() })).toThrow();
    expect(asked).not.toContain('c2');
  });
});
