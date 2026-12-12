import { Injectable } from '@nestjs/common';
import { PAGE_SIZE } from '../common.constants';
import type { PageArgs, PageSlice } from '../common.interface';
import type { PageQuery } from '../common.types';

// The cursor pages of the Pages policy: a page names its last item, and the next one starts after it
// — in SQL, by the Prisma arguments of a page and the page cut from its rows, or over a list already
// in memory.
@Injectable()
export class PaginationUtils {
  // The Prisma arguments of a page: one row more than the page, to know whether another one follows.
  args({ before, limit }: PageQuery): PageArgs {
    return { take: (limit ?? PAGE_SIZE) + 1, ...this.after(before) };
  }

  // The rows after the cursor, itself left out; from the first row without one.
  private after(before: string | undefined): Pick<PageArgs, 'cursor' | 'skip'> {
    return before ? { cursor: { id: before }, skip: 1 } : {};
  }

  pageOf<T extends { id: string }>(rows: T[], { limit }: PageQuery): PageSlice<T> {
    const size = limit ?? PAGE_SIZE;
    return rows.length > size
      ? { rows: rows.slice(0, size), next: rows[size - 1]?.id ?? null }
      : { rows, next: null };
  }

  // The same page over a list already in memory. A cursor no longer in the list ends it.
  slice<T extends { id: string }>(items: T[], { before, limit }: PageQuery): PageSlice<T> {
    const start = before ? items.findIndex((item) => item.id === before) + 1 : 0;
    if (before && start === 0) {
      return { rows: [], next: null };
    }
    return this.pageOf(items.slice(start), { limit });
  }
}
