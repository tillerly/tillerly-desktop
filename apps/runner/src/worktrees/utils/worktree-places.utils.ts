import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { WORKTREE_ID_LENGTH } from '../../protocol/worktrees/worktrees.constants';
import { RealPathUtils } from '../../projects/utils/real-path.utils';

// The folders the worktrees of every layout are found in, and the id a worktree is listed with.
@Injectable()
export class WorktreePlacesUtils {
  constructor(private readonly paths: RealPathUtils) {}

  // A worktree's id: the first characters of the SHA-256 of its path.
  idOf(path: string): string {
    return createHash('sha256').update(path).digest('hex').slice(0, WORKTREE_ID_LENGTH);
  }

  // The folders directly in a folder (RealPathUtils.foldersIn), for the listing; none when it cannot be
  // read — nor its kind (RealPathUtils.isFolder rejects then) —, or it is a link itself.
  foldersIn(path: string): Promise<string[]> {
    return this.paths
      .isFolder(path)
      .then((folder) => (folder ? this.paths.foldersIn(path) : []))
      .catch((): string[] => []);
  }
}
