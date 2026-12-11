import { Injectable } from '@nestjs/common';
import { accessSync, constants } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { EXTRA_PATH_DIRS } from '../claude.constants';

// Finds the Claude Code to run: the path it is given — the Harness page's, until the machine's
// settings name it —, else the first `claude` in PATH and the folders its installers write it
// to (D176). Never an editor's extension: a folder of the home a session could once write, where
// a "newer" binary would be run outside any sandbox at the next check.
@Injectable()
export class ClaudeBinaryUtils {
  resolve(configured: string | null): string | null {
    if (configured) {
      return this.isExecutable(configured) ? configured : null;
    }
    return this.findInPath(homedir());
  }

  private isExecutable(path: string): boolean {
    try {
      accessSync(path, constants.X_OK);
      return true;
    } catch {
      return false;
    }
  }

  private findInPath(home: string): string | null {
    const dirs = (process.env.PATH ?? '')
      .split(':')
      .filter(Boolean)
      .concat(EXTRA_PATH_DIRS.map((dir) => (dir.startsWith('/') ? dir : join(home, dir))));
    return dirs.map((dir) => join(dir, 'claude')).find((path) => this.isExecutable(path)) ?? null;
  }
}
