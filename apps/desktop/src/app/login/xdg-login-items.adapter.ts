import { Injectable } from '@nestjs/common';
import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import {
  APP_LOGIN_FLAG,
  AUTOSTART_FILE,
  LINUX_LAUNCHER_FILE,
  READ_MODE,
} from '../runner-app.constants';
import type { DesktopEntry, LoginProgram } from '../runner-app.interface';
import { LoginFilesUtils } from '../utils/login-files.utils';
import { LoginItems } from './login-items.port';

// Linux: ~/.config/autostart/tillerly-runner-app.desktop, which the desktop starts at
// login, and ~/.local/share/applications/tillerly-runner.desktop, which its applications' menu lists.
@Injectable()
export class XdgLoginItems extends LoginItems {
  readonly platform = 'linux';
  readonly packaged = false;

  private readonly autostart: DesktopEntry = {
    args: [APP_LOGIN_FLAG],
    autostart: true,
  };
  private readonly launcher: DesktopEntry = { args: [], autostart: false };

  constructor(private readonly files: LoginFilesUtils) {
    super();
  }

  async write(program: LoginProgram): Promise<void> {
    await this.writeEntry(this.autostartPath(), program, this.autostart);
    await this.writeEntry(this.launcherPath(), program, this.launcher);
  }

  private async writeEntry(
    path: string,
    program: LoginProgram,
    entry: DesktopEntry,
  ): Promise<void> {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, this.files.desktopEntry(program, entry), { mode: READ_MODE });
  }

  private autostartPath(): string {
    return join(homedir(), AUTOSTART_FILE);
  }

  private launcherPath(): string {
    return join(homedir(), LINUX_LAUNCHER_FILE);
  }
}
