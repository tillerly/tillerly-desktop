import { Injectable } from '@nestjs/common';
import type { HeardCommentsQuery } from '../vendors.interface';

// The comments of a pull request, or of an issue, Tillerly hears (D212): everyone's in a private
// repository, where only who was invited comments; in a public one, where anyone may, those of who may
// write in it. Each author is asked about once, and only when there is a comment and the repository is
// public; a question that fails fails the read, so that a comment is neither heard nor passed over by
// mistake.
@Injectable()
export class HeardCommentsUtils {
  async of<T>(query: HeardCommentsQuery<T>): Promise<T[]> {
    const comments = Array.from(query.comments);
    if (comments.length === 0 || !(await query.isPublic())) {
      return comments;
    }
    const heard = await this.writersAmong(query);
    return comments.filter((comment) => heard.has(query.authorOf(comment)));
  }

  // The authors who may write in the repository; one the code host does not name never may.
  private async writersAmong<T>({
    comments,
    authorOf,
    mayWrite,
  }: HeardCommentsQuery<T>): Promise<ReadonlySet<string | null>> {
    const writers = new Set<string | null>();
    for (const [author, comment] of new Map(comments.map((each) => [authorOf(each), each]))) {
      if (author !== null && (await mayWrite(author, comment))) {
        writers.add(author);
      }
    }
    return writers;
  }
}
