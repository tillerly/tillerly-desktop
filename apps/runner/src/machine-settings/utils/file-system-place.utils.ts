import { Injectable } from '@nestjs/common';
import { realpath } from 'node:fs/promises';
import { basename, dirname, join, normalize } from 'node:path';
import { FileFailureUtils } from '../../common/utils/file-failure.utils';
import { DATA_VOLUME_FIRMLINK, PLACE_ABSENT_CODES } from '../machine-settings.constants';

// The place the file system opens for a path, as a check of the sandbox's folders compares it (D227):
// normalized (`..`, `//`, `./`), through macOS's firmlink of the data volume, its links followed as far
// as it exists, in lower case — macOS's disk ignores case, and elsewhere a refusal compared in lower
// case refuses only more. A path compared as written is passed by every other spelling of its place.
@Injectable()
export class FileSystemPlaceUtils {
  constructor(private readonly failures: FileFailureUtils) {}

  async placeOf(path: string): Promise<string> {
    const real = await this.realOf(this.onSystemVolume(normalize(path)));
    return this.onSystemVolume(real).toLowerCase();
  }

  // The path without the firmlink, before the links are followed and after: a link's target may be
  // written through the data volume.
  private onSystemVolume(path: string): string {
    return path.replace(DATA_VOLUME_FIRMLINK, '') || '/';
  }

  // The path with the links of the part that exists followed; a part not there yet kept as written.
  // Only absence is passed over: a folder the Runner may not read rejects the check.
  private async realOf(path: string): Promise<string> {
    const real = await realpath(path).catch((failure: unknown) =>
      this.failures.absentOr(failure, null, PLACE_ABSENT_CODES),
    );
    if (real !== null) return real;
    return join(await this.realOf(dirname(path)), basename(path));
  }
}
