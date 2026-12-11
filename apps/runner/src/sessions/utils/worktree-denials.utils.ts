import { Injectable } from '@nestjs/common';
import { readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { FileFailureUtils } from '../../common/utils/file-failure.utils';
import { TICKET_GIT_DATA_FOLDER, PARTIAL_FOLDER } from '../../projects/projects.constants';
import { RepositoriesFolder } from '../../projects/repositories-folder.port';
import { RealPathUtils } from '../../projects/utils/real-path.utils';
import { ServedClonesUtils } from '../../projects/utils/served-clones.utils';

// The folders of the Runner's worktrees a session never writes (D86, D90): every one beside a clone the
// Runner serves, but the folder of its own slot — what the Runner lists, reads and deletes
// is then never a session's but its own slot's, which it does not touch while that session runs.
// Beside its own clone, of <repository>.tickets it writes its slot's folder only: not another slot's,
// nor the tickets of the layout before the slots' folders, nor the folders their git data is in. A
// path is denied there or not, so that a session never makes one either.
//
// What it cannot read refuses the session, never denies less: the member's folder the
// API cannot be asked for, a folder of clones or of its own tickets it may not list. Only a folder that
// is not there holds nothing (FileFailureUtils).
@Injectable()
export class WorktreeDenialsUtils {
  constructor(
    private readonly folder: RepositoriesFolder,
    private readonly clones: ServedClonesUtils,
    private readonly paths: RealPathUtils,
    private readonly failures: FileFailureUtils,
  ) {}

  async of(slotDir: string | null): Promise<string[]> {
    const all = await this.clones.worktreeFoldersOf(await this.folder.path());
    const own = slotDir === null ? null : dirname(slotDir);
    const [ownIdentity, identities] = await Promise.all([
      this.identityOf(own),
      Promise.all(all.map((path) => this.paths.identityOf(path))),
    ]);
    const others = all.filter(
      (path, index) => path !== own && (ownIdentity === null || identities[index] !== ownIdentity),
    );
    return others.concat(await this.inOwnFolderOf(slotDir));
  }

  // The identity of the folder of its own slot's tickets; none for a session in no slot.
  private identityOf(own: string | null): Promise<string | null> {
    return own === null ? Promise.resolve(null) : this.paths.identityOf(own);
  }

  // What it is denied in the folder of its own slot; nothing for a session in no slot.
  private async inOwnFolderOf(slotDir: string | null): Promise<string[]> {
    return slotDir === null ? [] : this.inOwnOf(dirname(slotDir), slotDir);
  }

  // Of the folder of its project's tickets, everything but its slot's folder: the folders of the git
  // data of the layout before the slots', there or not, and whatever else is in it.
  private async inOwnOf(own: string, slotDir: string): Promise<string[]> {
    const names = await readdir(own).catch((failure: unknown) =>
      this.failures.absentOr<string[]>(failure, []),
    );
    return Array.from(
      new Set(
        [join(own, TICKET_GIT_DATA_FOLDER), join(own, PARTIAL_FOLDER)].concat(
          names.map((name) => join(own, name)).filter((path) => path !== slotDir),
        ),
      ),
    );
  }
}
