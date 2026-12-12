import { describe, expect, test } from 'vitest';
import { PAGE_SIZE } from '../../src/common/common.constants';
import { PaginationUtils } from '../../src/common/utils/pagination.utils';

// The cursor pages of `PaginationUtils`: the first page reads one row more, a cursor starts after
// its row; one row more than the page names the next page, none is the last; a list in memory paged
// after its cursor, and ended by a cursor no longer in it.
const pages = new PaginationUtils();

const rows = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ id: `r${index + 1}` }));

describe('PaginationUtils.args', () => {
  test('Given the first page, when queried, then it reads one row more than the page', () => {
    expect(pages.args({ limit: 10 })).toEqual({ take: 11 });
    expect(pages.args({})).toEqual({ take: PAGE_SIZE + 1 });
  });

  test('Given a cursor, when queried, then the page starts after the row it names', () => {
    expect(pages.args({ before: 'r10', limit: 10 })).toEqual({
      take: 11,
      cursor: { id: 'r10' },
      skip: 1,
    });
  });
});

describe('PaginationUtils.pageOf', () => {
  test('Given one row more than the page, when cut, then the next page starts after its last row', () => {
    // when
    const page = pages.pageOf(rows(11), { limit: 10 });

    // then
    expect(page.rows).toHaveLength(10);
    expect(page.next).toBe('r10');
  });

  test('Given no row more than the page, when cut, then it is the last page', () => {
    expect(pages.pageOf(rows(10), { limit: 10 })).toEqual({ rows: rows(10), next: null });
    expect(pages.pageOf([], { limit: 10 })).toEqual({ rows: [], next: null });
  });
});

describe('PaginationUtils.slice', () => {
  test('Given a list in memory, when paged, then each page starts after the cursor', () => {
    // given
    const list = rows(25);

    // when
    const first = pages.slice(list, { limit: 10 });
    const second = pages.slice(list, { before: first.next ?? undefined, limit: 10 });
    const last = pages.slice(list, { before: second.next ?? undefined, limit: 10 });

    // then
    expect(first.rows.map((row) => row.id)).toEqual(rows(10).map((row) => row.id));
    expect(second.rows[0]?.id).toBe('r11');
    expect(last.rows.map((row) => row.id)).toEqual(['r21', 'r22', 'r23', 'r24', 'r25']);
    expect(last.next).toBeNull();
  });

  test('Given a cursor no longer in the list, when paged, then the list ends instead of starting over', () => {
    expect(pages.slice(rows(5), { before: 'gone', limit: 10 })).toEqual({ rows: [], next: null });
  });
});
