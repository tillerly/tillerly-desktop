import { Injectable } from '@nestjs/common';
import { realpath, stat } from 'node:fs/promises';
import { machinePathSchema } from '../../../bridge/bridge.validators';
import type { MachineChange } from '../../../bridge/bridge.types';
import { FileFailureUtils } from '../../../common/utils/file-failure.utils';
import { LINK_NOWHERE_CODES } from '../machine.constants';
import type { NamedChange } from '../machine.types';

// The folder a refused link leads to (D206), read on this machine when its person allows it: the Runner
// tells the link alone, and an agent may have pointed it elsewhere since, so the dialog names the folder it
// leads to now, and that folder is the one allowed, whatever the link becomes.
@Injectable()
export class LinkFolderUtils {
  constructor(private readonly failures: FileFailureUtils) {}

  // The change with the folder in the link's place; null when the link is gone, leads to no folder, or to
  // one whose name the dialog could not show whole. Any other change as it is.
  async named(change: MachineChange): Promise<NamedChange | null> {
    return change.kind === 'allow_link_folder'
      ? this.changeOf(await this.folderOf(change.link))
      : change;
  }

  private changeOf(folder: string | null): NamedChange | null {
    const path = machinePathSchema.safeParse(folder);
    return path.success && path.data === folder ? { kind: 'allow_link', path: path.data } : null;
  }

  private async folderOf(link: string): Promise<string | null> {
    return Promise.all([realpath(link), stat(link)]).then(
      ([real, stats]) => (stats.isDirectory() ? real : null),
      (failure: unknown) =>
        this.failures.absentOr<string | null>(failure, null, LINK_NOWHERE_CODES),
    );
  }
}
