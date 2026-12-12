import { Injectable } from '@nestjs/common';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { NodeBinInput } from '../sessions.interface';

// The node of a session's `PATH`: the nvm Node bin folder of the version a repository's `.nvmrc`
// asks for, so that the agent's npm and npx commands run with it.
@Injectable()
export class NodePathUtils {
  // The bin folder of the nvm Node version the repository asks for in .nvmrc, so the agent's npm and
  // npx commands run with it. "24" picks the newest installed 24.x; aliases such as lts/* are ignored.
  nvmNodeBin({ repoPath, home }: NodeBinInput): string | null {
    const nvmrc = join(repoPath, '.nvmrc');
    const versionsDir = join(home, '.nvm', 'versions', 'node');
    if (!existsSync(nvmrc) || !existsSync(versionsDir)) {
      return null;
    }
    const wanted = readFileSync(nvmrc, 'utf8').trim().replace(/^v/, '');
    if (!/^\d+(\.\d+){0,2}$/.test(wanted)) {
      return null;
    }
    const match = readdirSync(versionsDir)
      .filter((name) => /^v\d+\.\d+\.\d+$/.test(name))
      .filter((name) => name === `v${wanted}` || name.startsWith(`v${wanted}.`))
      .sort((a, b) => this.newestFirst(a, b))[0];
    return match ? join(versionsDir, match, 'bin') : null;
  }

  private newestFirst(a: string, b: string): number {
    const [left, right] = [this.versionParts(a), this.versionParts(b)];
    return (
      [0, 1, 2]
        .map((index) => (right[index] ?? 0) - (left[index] ?? 0))
        .find((difference) => difference !== 0) ?? 0
    );
  }

  private versionParts(name: string): number[] {
    return name.replace(/^v/, '').split('.').map(Number);
  }
}
