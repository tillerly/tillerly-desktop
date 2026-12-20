import { Injectable } from '@nestjs/common';
import { join } from 'node:path';
import type { DomainError } from '../../common/domain-error';
import { PathContainmentUtils } from '../../common/utils/path-containment.utils';
import {
  HOME_CREDENTIAL_FILES,
  HOME_GIT_CONFIG,
  HOME_NO_READ,
  HOME_SECRET_DIRS,
} from '../../sessions/sessions.constants';
import { CacheFolderProtected } from '../machine-settings.errors';
import type { ProtectedPlaces } from '../machine-settings.interface';

// Whether a folder of code may be added for the sessions to write (D176): never one inside what a
// confined session's sandbox denies whatever the machine's settings add — the Runner's data, the SSH
// keys, git's configuration, the logins' files, the folders no session reads (RunSandboxUtils' rules,
// whose denials win over a writable folder). A folder holding one of them may be added: the rest of it
// is opened, and what it holds stays closed.
@Injectable()
export class CacheFolderUtils {
  constructor(private readonly paths: PathContainmentUtils) {}

  refusalOf(folder: string, { home, dataDir, noRead }: ProtectedPlaces): DomainError | null {
    const inHome = [HOME_SECRET_DIRS, HOME_GIT_CONFIG, HOME_CREDENTIAL_FILES, HOME_NO_READ]
      .flat()
      .map((path) => join(home, path));
    const closed = [dataDir].concat(inHome, noRead);
    return closed.some((place) => this.paths.isWithin(place, folder))
      ? new CacheFolderProtected(folder)
      : null;
  }
}
