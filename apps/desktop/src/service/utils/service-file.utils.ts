import { Injectable } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { mkdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

// The service's own file: it states the values of the variables the member chose, so it is
// the user's only, written whole — a file beside it, renamed over it — or not at all.
@Injectable()
export class ServiceFileUtils {
  async write(path: string, text: string): Promise<void> {
    await mkdir(dirname(path), { recursive: true });
    const beside = `${path}.${process.pid}.tmp`;
    await writeFile(beside, text, { mode: 0o600 });
    await rename(beside, path);
  }

  // Its text, or null when there is none.
  read(path: string): string | null {
    try {
      return readFileSync(path, 'utf8');
    } catch {
      return null;
    }
  }

  // Whether there was one.
  async remove(path: string): Promise<boolean> {
    const there = await this.exists(path);
    await rm(path, { force: true });
    return there;
  }

  // When it was last written, as an ISO date, or null when there is none.
  async modifiedAt(path: string): Promise<string | null> {
    return stat(path).then(
      (found) => found.mtime.toISOString(),
      () => null,
    );
  }

  async exists(path: string): Promise<boolean> {
    return stat(path).then(
      () => true,
      () => false,
    );
  }
}
