import { Injectable } from '@nestjs/common';
import { lstat, readdir, stat } from 'node:fs/promises';
import { isAbsolute, join, relative, sep } from 'node:path';
import { FileFailureUtils } from '../../common/utils/file-failure.utils';
import type { TicketRepositoryAt } from '../projects.interface';
import type { PathKind } from '../projects.types';

// What the Runner reads of the paths on its disk, each rule stated once: what a clone is, what a whole
// ticket's repository is, the folders of a folder. And what it deletes or writes in a folder a session
// could write in: every folder from that one down to the path is a folder, never a link a
// session put in its place — Node's `rm` and `rename` follow a link in a path's parents, and would
// reach out of it. What is not there is none; what it cannot read is thrown, never read as none
// (FileFailureUtils: a security check never fails open in silence): a clone or a folder hidden so would be denied to no
// session.
@Injectable()
export class RealPathUtils {
  constructor(private readonly failures: FileFailureUtils) {}

  // Whether `path` is `within` or below it, as written: no `..` out of it, nor another root.
  isBelow(within: string, path: string): boolean {
    const below = relative(within, path);
    return !(below === '..' || below.startsWith(`..${sep}`) || isAbsolute(below));
  }

  // Whether `within` is a folder and every part of `path` below it that is there is a folder too, not a
  // link; a part not there yet holds nothing to follow. False for a path out of `within`. A part it
  // cannot read rejects (kindOf): a deletion that cannot see its path stops, never goes on.
  async isInside(within: string, path: string): Promise<boolean> {
    const out = !this.isBelow(within, path);
    const parts = out
      ? []
      : relative(within, path)
          .split(sep)
          .filter((part) => part !== '');
    const chain = parts.map((_, index) => join(within, parts.slice(0, index + 1).join(sep)));
    const kinds = await Promise.all([within].concat(chain).map((each) => this.kindOf(each)));
    // The parts there: down to the first one missing, below which nothing is.
    const present = kinds.slice(0, kinds.concat('missing').indexOf('missing'));
    return !out && kinds[0] === 'folder' && present.every((kind) => kind === 'folder');
  }

  // Whether the path is a folder, not a link.
  async isFolder(path: string): Promise<boolean> {
    return (await this.kindOf(path)) === 'folder';
  }

  // Whether the path is a file, not a link.
  async isFile(path: string): Promise<boolean> {
    return (await this.kindOf(path)) === 'file';
  }

  // Whether a folder is a clone: a `.git` folder of its own — a worktree has a `.git` file —, read as
  // the disk has it (a `.git` that is a link to a folder is one). The scan of a folder and the clones
  // the Runner serves both ask this. No `.git`: none; one it cannot read is rejected, for the caller to
  // refuse (a session's denials) or pass over (a listing).
  isClone(path: string): Promise<boolean> {
    return stat(join(path, '.git')).then(
      (git) => git.isDirectory(),
      (failure: unknown) => this.failures.absentOr(failure, false),
    );
  }

  // Whether a ticket's repository is there whole (D86), nothing of it a link: its worktree a folder
  // with a `.git` file, its git data with its HEAD. The open of a ticket and the listing of the
  // Runner's worktrees both ask this.
  async isTicketRepository({ worktree, gitData }: TicketRepositoryAt): Promise<boolean> {
    const checks = await Promise.all([
      this.isFolder(worktree),
      this.isFile(join(worktree, '.git')),
      this.isFile(join(gitData, 'HEAD')),
    ]);
    return checks.every(Boolean);
  }

  // The folders directly in a folder — not a link, nor one starting with a dot: git data, or one being
  // made. Rejects when the folder cannot be read; a link to a folder is read.
  async foldersIn(path: string): Promise<string[]> {
    const entries = await readdir(path, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
      .map((entry) => join(path, entry.name));
  }

  // A folder's identity on its disk — its device and inode —, however its path is spelled (a case the
  // disk ignores, a link on the way); none when it is not there, rejected when it cannot be read: a
  // session's denials and a slot's being in use both tell folders apart by it.
  identityOf(path: string): Promise<string | null> {
    return stat(path).then(
      ({ dev, ino }) => `${dev}:${ino}`,
      (failure: unknown) => this.failures.absentOr<string | null>(failure, null),
    );
  }

  // What is at a path, its link itself when it is one: a link is neither a folder nor a file. Missing
  // when it is not there (ENOENT); any other failure of lstat rejected, never read as missing:
  // `isInside` passes a part that is missing.
  private kindOf(path: string): Promise<PathKind> {
    return lstat(path).then(
      (entry): PathKind =>
        (
          [
            [entry.isDirectory(), 'folder'],
            [entry.isFile(), 'file'],
          ] as const
        ).find(([is]) => is)?.[1] ?? 'other',
      (failure: unknown) => this.failures.absentOr<PathKind>(failure, 'missing'),
    );
  }
}
