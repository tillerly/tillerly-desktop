import { Injectable } from '@nestjs/common';
import { GITHUB_COMMENT_CURSOR, GITHUB_CURSOR_SEPARATOR } from '../github.constants';
import type { GitHubComment, GitHubCommentPosition } from '../github.interface';

// GitHub's cursors, opaque to the domain. A comment's is its creation time and its
// id, `<createdAt>|<id>`, ordered by the time, then the id: the three kinds of comments have three
// spaces of ids, and only their time orders them together. A page's is GitHub's own end cursor.
@Injectable()
export class GitHubCursorUtils {
  ofComment(comment: Pick<GitHubComment, 'createdAt' | 'id'>): string {
    return `${comment.createdAt}${GITHUB_CURSOR_SEPARATOR}${comment.id}`;
  }

  // A comment's cursor read back; null for a value that is no cursor of GitHub's.
  positionOf(cursor: string | null): GitHubCommentPosition | null {
    const [, createdAt = '', id = ''] = GITHUB_COMMENT_CURSOR.exec(cursor ?? '') ?? [];
    return createdAt && !Number.isNaN(Date.parse(createdAt)) ? { createdAt, id: Number(id) } : null;
  }

  // Whether a comment comes after a position: a later time, or the same time and a higher id. Every
  // comment comes after none.
  isAfter(comment: GitHubCommentPosition, after: GitHubCommentPosition | null): boolean {
    return after === null || this.compare(comment, after) > 0;
  }

  // The cursor of the newest comment; null when none is a cursor.
  newest(cursors: readonly (string | null)[]): string | null {
    return cursors.reduce<string | null>((newest, cursor) => {
      const position = this.positionOf(cursor);
      return position && this.isAfter(position, this.positionOf(newest)) ? cursor : newest;
    }, null);
  }

  // Oldest first, as the port lists the comments.
  compare(a: GitHubCommentPosition, b: GitHubCommentPosition): number {
    return Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id - b.id;
  }
}
