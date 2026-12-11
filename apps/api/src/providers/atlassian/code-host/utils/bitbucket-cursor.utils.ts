import { Injectable } from '@nestjs/common';
import { BITBUCKET_CURSOR_SEPARATOR } from '../bitbucket.constants';
import type { BitbucketCommentPayload } from '../bitbucket.types';

// Bitbucket's cursors, opaque to the domain. A comment's is its creation time and
// its id, `<created_on>|<id>`, ordered by the id alone — Bitbucket's ids grow —; a bare id, what the
// tickets and the resolvers held before, is read as one, so that no review is lost nor started twice.
// A page's is its number.
@Injectable()
export class BitbucketCursorUtils {
  ofComment(comment: BitbucketCommentPayload): string {
    return `${comment.created_on ?? ''}${BITBUCKET_CURSOR_SEPARATOR}${comment.id}`;
  }

  // The id a comment's cursor ends with; 0 for a value that is no cursor.
  commentIdOf(cursor: string | null): number {
    const id = Number((cursor ?? '').split(BITBUCKET_CURSOR_SEPARATOR).at(-1));
    return Number.isInteger(id) && id > 0 ? id : 0;
  }

  // The cursor of the highest id; null when none is a cursor.
  newest(cursors: readonly (string | null)[]): string | null {
    return cursors.reduce<string | null>(
      (newest, cursor) => (this.commentIdOf(cursor) > this.commentIdOf(newest) ? cursor : newest),
      null,
    );
  }

  // The page a cursor names, from 1: the first for none, or for a value that is no page.
  pageOf(cursor: string | null): number {
    const page = Number(cursor);
    return Number.isInteger(page) && page > 1 ? page : 1;
  }

  // The cursor of the page after this one, when Bitbucket says there is one.
  nextOf(page: number, next: string | undefined): string | null {
    return next === undefined ? null : String(page + 1);
  }
}
