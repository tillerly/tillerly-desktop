import { Injectable } from '@nestjs/common';
import { join } from 'node:path';
import { IGNORED_FILES_TIMEOUT_MS } from '../projects.constants';
import { GitUtils } from './git.utils';

// The local secrets of a clone, whatever the project calls them: the files its git ignores (.env,
// application-local.properties, local.settings.json, .mcp.json…), wherever they are. What sits in a
// folder git ignores whole is not one: it is what the repository installs or builds (node_modules,
// vendor, .venv, target), which a worktree links, git listing its files one by one when it cannot
// fold the folder (npm workspaces). No agent's tool and no confined command reads them. Git is the
// Runner's (GitUtils): none of the clone's hooks nor its fsmonitor runs, none of the Runner's GIT_*.
@Injectable()
export class LocalSecretsUtils {
  constructor(private readonly gitUtils: GitUtils) {}

  // The local secrets of the clone at that path: none when git cannot list them.
  async of(repoPath: string): Promise<string[]> {
    const listed = await this.git(repoPath, [
      'ls-files',
      '-z',
      '--others',
      '--ignored',
      '--exclude-standard',
      '--directory',
    ]);
    const files = listed.split('\0').filter((path) => path !== '' && !path.endsWith('/'));
    const ignoredFolders = new Set(
      (await this.git(repoPath, ['check-ignore', '--', ...this.foldersOf(files)])).split('\n'),
    );
    return files
      .filter((path) => !this.foldersOf([path]).some((folder) => ignoredFolders.has(folder)))
      .map((path) => join(repoPath, path));
  }

  // Every folder above these paths, as git names a folder: `a/`, `a/b/`.
  private foldersOf(paths: readonly string[]): string[] {
    return [
      ...new Set(
        paths.flatMap((path) =>
          path
            .split('/')
            .slice(0, -1)
            .map((_, index, parts) => `${parts.slice(0, index + 1).join('/')}/`),
        ),
      ),
    ];
  }

  // What git printed, or nothing when it failed or found nothing (check-ignore exits 1 then).
  private async git(repoPath: string, args: string[]): Promise<string> {
    const result = await this.gitUtils.run(['-C', repoPath, ...args], {
      timeoutMs: IGNORED_FILES_TIMEOUT_MS,
    });
    return result.code === 0 ? result.stdout : '';
  }
}
