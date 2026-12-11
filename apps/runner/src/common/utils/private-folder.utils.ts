import { Injectable } from '@nestjs/common';
import type { Stats } from 'node:fs';
import { FolderNotPrivate } from '../common.errors';
import type { DomainError } from '../domain-error';

// Whether a folder is the user's alone (D176): a folder, not a link, owned by the user, which no
// one else reads, writes nor enters. A run's TMPDIR is made in the machine's temporary folder — `/tmp`
// on Linux, shared by every user —, so the Runner makes and removes only the folders that are.
@Injectable()
export class PrivateFolderUtils {
  // What a private folder is, each rule in turn.
  private readonly rules: readonly ((stats: Stats, uid: number) => boolean)[] = [
    (stats) => stats.isDirectory() && !stats.isSymbolicLink(),
    (stats, uid) => stats.uid === uid,
    (stats) => (stats.mode & 0o077) === 0,
  ];

  isPrivate(stats: Stats | null, uid: number): boolean {
    return stats !== null && this.rules.every((holds) => holds(stats, uid));
  }

  // The refusal of a folder that is not; null: it is. No stats: it is not there.
  refusalOf(path: string, stats: Stats | null, uid: number): DomainError | null {
    return this.isPrivate(stats, uid) ? null : new FolderNotPrivate(path);
  }
}
