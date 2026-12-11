import { Inject, Injectable } from '@nestjs/common';
import type { Stats } from 'node:fs';
import { lstat, mkdir, readdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { assertNoRefusal } from '../common/assert';
import { PathContainmentUtils } from '../common/utils/path-containment.utils';
import { PrivateFolderUtils } from '../common/utils/private-folder.utils';
import { RUNNER_CONFIG } from '../config/config.constants';
import { ID_PATTERN } from '../protocol/common/common.constants';
import type { RunnerConfig } from '../config/config.interface';
import { RUN_TMP_PREFIX } from './sessions.constants';

// The private folders of each run: <dataDir>/runs/<id>, the harness's settings and its MCP config,
// which hold the connectors' credentials and the run token; and its TMPDIR, <TMPDIR>/tillerly-run-<id>
// (D176). Removed when the run ends, and what a job ended with no chance to remove (a kill -9 of
// the Runner) by the sweep. A run's id names one folder under each root, or the job is refused.
@Injectable()
export class RunFilesService {
  constructor(
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    private readonly paths: PathContainmentUtils,
    private readonly folders: PrivateFolderUtils,
  ) {}

  // Refused (FolderNotUnderRoot) when the id is not one folder's name under <dataDir>/runs.
  dirOf(runId: string): string {
    return this.paths.childOf(this.config.runsDir, runId);
  }

  // The run's TMPDIR, refused as dirOf is.
  tmpDirOf(runId: string): string {
    return this.paths.childOf(this.config.tmpDir, `${RUN_TMP_PREFIX}${runId}`);
  }

  // The run's TMPDIR made, the user's alone: one there already — made by another user of a
  // shared `/tmp`, or a link — refuses the session.
  async makeTmpDir(runId: string): Promise<string> {
    const dir = this.tmpDirOf(runId);
    await mkdir(this.config.tmpDir, { recursive: true });
    await mkdir(dir, { mode: 0o700 }).catch(() => undefined);
    assertNoRefusal(this.folders.refusalOf(dir, await this.statsOf(dir), this.config.uid));
    return dir;
  }

  // What lstat says of a path; null: nothing there, or nothing it may read.
  private statsOf(path: string): Promise<Stats | null> {
    return lstat(path).catch(() => null);
  }

  // A run's folders removed; one already gone, that cannot be, or that is no folder of a run, is let
  // be.
  async remove(runId: string): Promise<void> {
    await Promise.all(
      [() => this.dirOf(runId), () => this.tmpDirOf(runId)].map((folderOf) =>
        Promise.resolve()
          .then(() => rm(folderOf(), { recursive: true, force: true }))
          .catch(() => undefined),
      ),
    );
  }

  // Whether a name of the temporary folder is a run's: the runs' prefix, then an id of ID_PATTERN.
  private isRunTmp(name: string): boolean {
    return name.startsWith(RUN_TMP_PREFIX) && ID_PATTERN.test(name.slice(RUN_TMP_PREFIX.length));
  }

  // The folders of every run but those held, removed: the runs whose files were.
  async removeAllBut(held: (runId: string) => boolean): Promise<string[]> {
    const [files, tmp] = await Promise.all([
      readdir(this.config.runsDir).catch((): string[] => []),
      readdir(this.config.tmpDir).catch((): string[] => []),
    ]);
    // Of the temporary folder, only the runs' folders — the runs' prefix and an id after it — of this
    // user's alone: never one another user made in a shared `/tmp`, which a removal could be led
    // through, nor another tool's.
    const runTmp = tmp.filter((name) => this.isRunTmp(name));
    const ownRunTmp = await Promise.all(
      runTmp.map(async (name) =>
        this.folders.isPrivate(
          await this.statsOf(resolve(this.config.tmpDir, name)),
          this.config.uid,
        ),
      ),
    );
    const runIds = files.concat(
      runTmp
        .filter((_name, index) => ownRunTmp[index])
        .map((name) => name.slice(RUN_TMP_PREFIX.length)),
    );
    const orphans = Array.from(new Set(runIds)).filter((runId) => !held(runId));
    await Promise.all(orphans.map((runId) => this.remove(runId)));
    return orphans;
  }
}
