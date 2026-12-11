import { Injectable } from '@nestjs/common';
import { basename, matchesGlob } from 'node:path';
import { NO_READ_NAMES, NO_WRITE_NAMES, SANDBOX_NAMES, WALK_SKIPPED } from '../sessions.constants';
import type { NamedFiles, NamedFilesInput } from '../sessions.interface';
import type { SandboxNames } from '../sessions.types';
import { BoundedWalkUtils } from './bounded-walk.utils';

// What of NO_READ_NAMES and NO_WRITE_NAMES a session's sandbox must name by its path (D113): nothing
// where it reads the names as globs; elsewhere, the files and folders of those names found when the
// session starts below the home and the service's API, by the bounded walk (BoundedWalkUtils: down
// to WALK_DEPTH folders, never in a folder of WALK_SKIPPED nor through a link to a folder). One made
// after the session started is not among them.
@Injectable()
export class NamedFilesUtils {
  private readonly listings: Record<SandboxNames, (input: NamedFilesInput) => Promise<string[]>> = {
    globs: () => Promise.resolve([]),
    paths: (input) => this.find(input),
  };

  // Every name the walk keeps.
  private readonly walked: readonly string[] = NO_READ_NAMES.concat(NO_WRITE_NAMES);

  constructor(private readonly walk: BoundedWalkUtils) {}

  async of(input: NamedFilesInput): Promise<NamedFiles> {
    const found = await this.listings[SANDBOX_NAMES[input.platform]](input);
    return {
      noRead: found.filter((path) => this.isNamed(path, NO_READ_NAMES)),
      noWrite: found.filter((path) => this.isNamed(path, NO_WRITE_NAMES)),
    };
  }

  // The files and folders named one of NO_READ_NAMES or NO_WRITE_NAMES below the roots, each once. A
  // folder of the home it cannot list is passed over: nothing of it is named.
  async find({ roots, skipped }: NamedFilesInput): Promise<string[]> {
    const found = await this.walk.below({
      roots,
      skippedNames: WALK_SKIPPED,
      skipped,
      keeps: (entry) => this.isNamed(entry.name, this.walked),
    });
    return found.kept;
  }

  private isNamed(path: string, names: readonly string[]): boolean {
    const name = basename(path);
    return names.some((pattern) => matchesGlob(name, pattern));
  }
}
