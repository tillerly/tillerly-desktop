import { Injectable } from '@nestjs/common';
import type { RefusedFolder } from '../../protocol/sandbox/sandbox.types';
import { LinkToOutsideFolder } from '../sessions.errors';

// The folders a session was refused that its person may allow from its page (D206): the link that kept it
// from starting, by its own path, never where it leads; and the tools' folders of code its sandbox did not
// let it write. A link to what no session reads, or into a cache, is none: allowing it changes nothing.
@Injectable()
export class RefusedFoldersUtils {
  // What a session that did not start was refused.
  ofFailure(failure: unknown): RefusedFolder[] {
    return failure instanceof LinkToOutsideFolder ? [{ kind: 'link', path: failure.link }] : [];
  }

  // What one that ran was refused: the folders its log was given a hint for.
  ofCaches(folders: readonly string[]): RefusedFolder[] {
    return folders.map((path) => ({ kind: 'cache', path }));
  }
}
