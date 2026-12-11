import { Inject, Injectable } from '@nestjs/common';
import { copyFile, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import {
  APP_ICONS,
  LOGIN_AGENT_FILE,
  MAC_LAUNCHER,
  MAC_LAUNCHER_EXECUTABLE,
  READ_MODE,
  SCRIPT_MODE,
} from '../runner-app.constants';
import type { LoginProgram } from '../runner-app.interface';
import { LoginFilesUtils } from '../utils/login-files.utils';
import { LoginItems } from './login-items.port';

// macOS: a launchd agent of the user, ~/Library/LaunchAgents/tillerly.runner-app.plist,
// which starts the app at the next login — written, not loaded: the app runs already —, and
// ~/Applications/Tillerly Runner.app, a script in an application's folder that Spotlight and
// Launchpad find.
@Injectable()
export class LaunchdLoginItems extends LoginItems {
  readonly platform = 'darwin';
  readonly packaged = false;

  constructor(
    private readonly files: LoginFilesUtils,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {
    super();
  }

  async write(program: LoginProgram): Promise<void> {
    await this.writeAgent(program);
    await this.writeLauncher(program);
  }

  async remove(): Promise<string[]> {
    const paths = [this.agentPath(), this.launcherPath()];
    const there = await Promise.all(paths.map((path) => this.exists(path)));
    await Promise.all(paths.map((path) => rm(path, { recursive: true, force: true })));
    return paths.filter((_, index) => there[index]);
  }

  private async writeAgent(program: LoginProgram): Promise<void> {
    const path = this.agentPath();
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, this.files.agent(program), { mode: READ_MODE });
  }

  private async writeLauncher(program: LoginProgram): Promise<void> {
    const contents = join(this.launcherPath(), 'Contents');
    await mkdir(join(contents, 'MacOS'), { recursive: true });
    await mkdir(join(contents, 'Resources'), { recursive: true });
    await writeFile(join(contents, 'Info.plist'), this.files.launcherInfo(this.config.version), {
      mode: READ_MODE,
    });
    await writeFile(
      join(contents, 'MacOS', MAC_LAUNCHER_EXECUTABLE),
      this.files.launcherScript(program),
      { mode: SCRIPT_MODE },
    );
    await copyFile(
      join(program.assetsDir, APP_ICONS.icns),
      join(contents, 'Resources', APP_ICONS.icns),
    );
  }

  private exists(path: string): Promise<boolean> {
    return stat(path).then(
      () => true,
      () => false,
    );
  }

  private agentPath(): string {
    return join(homedir(), LOGIN_AGENT_FILE);
  }

  private launcherPath(): string {
    return join(homedir(), MAC_LAUNCHER);
  }
}
