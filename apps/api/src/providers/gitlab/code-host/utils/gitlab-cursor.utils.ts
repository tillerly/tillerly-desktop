import { Injectable } from '@nestjs/common';
import { GITLAB_CURSOR_SEPARATOR } from '../gitlab.constants';
import type { GitLabNotePayload } from '../gitlab.types';

// GitLab's cursors, opaque to the domain. A note's is its creation time and its id,
// `<created_at>|<id>`, ordered by the id alone — the notes of GitLab have one space of ids, which
// grow. A page's is its number; a branch's page is where it starts in the branches read.
@Injectable()
export class GitLabCursorUtils {
  ofNote(note: GitLabNotePayload): string {
    return [note.created_at, note.id].join(GITLAB_CURSOR_SEPARATOR);
  }

  // The id a note's cursor ends with; 0 for a value that is no cursor.
  noteIdOf(cursor: string | null): number {
    const id = Number(cursor?.split(GITLAB_CURSOR_SEPARATOR).at(-1));
    return Number.isInteger(id) && id > 0 ? id : 0;
  }

  // The cursor of the highest id; null when none is a cursor.
  newest(cursors: readonly (string | null)[]): string | null {
    return cursors.reduce<string | null>(
      (newest, cursor) => (this.noteIdOf(cursor) > this.noteIdOf(newest) ? cursor : newest),
      null,
    );
  }

  // The page a cursor names, from 1: the first for none, or for a value that is no page.
  pageOf(cursor: string | null): number {
    const page = Number(cursor);
    return Number.isInteger(page) && page > 1 ? page : 1;
  }

  // The cursor of the page GitLab named next in its header; null when it named none, the list ending
  // with the page read.
  cursorOf(next: number | null): string | null {
    return next === null ? null : String(next);
  }

  // Where a cursor starts in a list read whole, from 0: the start for none, or for a value that is no
  // position.
  offsetOf(cursor: string | null): number {
    const offset = Number(cursor);
    return Number.isInteger(offset) && offset > 0 ? offset : 0;
  }

  // The cursor of what follows a slice of a list read whole; null when the slice ends it.
  nextOffsetOf(end: number, total: number): string | null {
    return end < total ? String(end) : null;
  }
}
