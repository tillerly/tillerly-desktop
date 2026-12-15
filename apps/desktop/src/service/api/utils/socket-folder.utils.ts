import { Injectable } from '@nestjs/common';
import { lstat, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { assertNoRefusal, raise } from '../../../common/assert';
import type { DomainError } from '../../../common/domain-error';
import { ProcessUtils } from '../../../common/utils/process.utils';
import type { RunnerHost } from '../../../config/config.interface';
import {
  DARWIN_GETCONF,
  DARWIN_TEMP_DIR,
  RUNTIME_DIR_VARIABLE,
  SOCKET_FILE,
  SOCKET_FOLDER,
  SOCKET_FOLDER_MODE,
  SOCKET_PATH_MAX,
  START_SAID,
} from '../api-service.constants';
import { ApiStartFailed } from '../api-service.errors';
import type { ApiStartRefusal, SocketFolderFacts } from '../api-service.interface';

// PostgreSQL's socket's folder: short, since a Unix socket's path is at most
// 103 characters and a home may be long — the user's own temporary folder on macOS (getconf
// DARWIN_USER_TEMP_DIR, /var/folders/…/T/), $XDG_RUNTIME_DIR on Linux (/run/user/<uid>) —, and
// refused unless it is a folder, not a link, of this user's only (0700).
@Injectable()
export class SocketFolderUtils {
  private readonly parents: Readonly<
    Record<string, (host: RunnerHost) => Promise<string | undefined>>
  > = {
    darwin: () => this.darwinTempDir(),
    linux: (host) => Promise.resolve(host.environment[RUNTIME_DIR_VARIABLE]),
  };

  private readonly rules: readonly ApiStartRefusal<SocketFolderFacts>[] = [
    {
      holds: (facts) =>
        facts.directory && facts.owner === facts.uid && facts.mode === SOCKET_FOLDER_MODE,
      refusal: (facts) =>
        new ApiStartFailed('postgres', START_SAID.socketFolderUnsafe(facts.folder)),
    },
    {
      holds: (facts) => Buffer.byteLength(facts.socketPath) <= SOCKET_PATH_MAX,
      refusal: (facts) =>
        new ApiStartFailed('postgres', START_SAID.socketPathLong(facts.socketPath)),
    },
  ];

  constructor(private readonly processes: ProcessUtils) {}

  // The folder made when missing, then checked; its path.
  async folderOf(host: RunnerHost): Promise<string> {
    const parent = await (this.parents[host.platform] ?? this.parents.linux)(host);
    const folder = join(
      parent ?? raise(new ApiStartFailed('postgres', START_SAID.noRuntimeDir)),
      SOCKET_FOLDER,
    );
    await mkdir(folder, { recursive: true, mode: SOCKET_FOLDER_MODE });
    const found = await lstat(folder);
    assertNoRefusal(
      this.refusalOf({
        folder,
        directory: found.isDirectory() && !found.isSymbolicLink(),
        owner: found.uid,
        uid: host.uid,
        mode: found.mode & 0o777,
        socketPath: join(folder, SOCKET_FILE),
      }),
    );
    return folder;
  }

  refusalOf(facts: SocketFolderFacts): DomainError | null {
    return this.rules.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  private async darwinTempDir(): Promise<string | undefined> {
    const read = await this.processes.execFile({
      file: DARWIN_GETCONF,
      args: DARWIN_TEMP_DIR.concat(),
      env: {},
    });
    const folder = read.stdout.trim();
    return read.code === 0 && folder !== '' ? folder : undefined;
  }
}
