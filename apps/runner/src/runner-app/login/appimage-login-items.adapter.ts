import { Inject, Injectable } from '@nestjs/common';
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { APPIMAGE_VARIABLE } from '../../service/service.constants';
import { Desktop } from '../desktop/desktop.port';
import {
  APP_ENVIRONMENT,
  APP_ICONS,
  APP_LOGIN_FLAG,
  APPIMAGE_AUTOSTART_FILE,
  APPIMAGE_ICON_FILE,
  APPIMAGE_LAUNCHER_FILE,
  READ_MODE,
} from '../runner-app.constants';
import type { DesktopEntry, LoginProgram } from '../runner-app.interface';
import type { AppEnvironment } from '../runner-app.types';
import { LoginFilesUtils } from '../utils/login-files.utils';
import { LoginItems } from './login-items.port';

// Tillerly Desktop installed on Linux: the AppImage's own entries, written at each of its
// starts — ~/.config/autostart/tillerly.desktop, which starts it at login, and
// ~/.local/share/applications/tillerly.desktop, which its applications' menu lists and which takes
// tillerly:// links —, each running the AppImage where it is now, its icon copied beside the
// user's: the AppImage's own folder moves at each of its starts. The application is then made the
// links' handler.
@Injectable()
export class AppImageLoginItems extends LoginItems {
  readonly platform = 'linux';
  readonly packaged = true;

  private readonly autostart: DesktopEntry = { args: [APP_LOGIN_FLAG], autostart: true };
  // %u: the link the system opens it with.
  private readonly launcher: DesktopEntry = { args: ['%u'], autostart: false };

  constructor(
    private readonly files: LoginFilesUtils,
    private readonly desktop: Desktop,
    @Inject(APP_ENVIRONMENT) private readonly environment: AppEnvironment,
  ) {
    super();
  }

  async write(program: LoginProgram): Promise<void> {
    const appImage = this.environment[APPIMAGE_VARIABLE] ?? '';
    await this.writeIcon(program);
    await this.writeEntry(this.pathOf(APPIMAGE_AUTOSTART_FILE), appImage, this.autostart);
    await this.writeEntry(this.pathOf(APPIMAGE_LAUNCHER_FILE), appImage, this.launcher);
    this.desktop.handleLinks();
  }

  async remove(): Promise<string[]> {
    const paths = [APPIMAGE_AUTOSTART_FILE, APPIMAGE_LAUNCHER_FILE, APPIMAGE_ICON_FILE].map(
      (file) => this.pathOf(file),
    );
    await Promise.all(paths.map((path) => rm(path, { force: true })));
    return paths;
  }

  private async writeIcon(program: LoginProgram): Promise<void> {
    const path = this.pathOf(APPIMAGE_ICON_FILE);
    await mkdir(dirname(path), { recursive: true });
    await copyFile(join(program.assetsDir, APP_ICONS.png), path);
  }

  private async writeEntry(path: string, appImage: string, entry: DesktopEntry): Promise<void> {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, this.files.appImageEntry(appImage, entry), { mode: READ_MODE });
  }

  private pathOf(file: string): string {
    return join(homedir(), file);
  }
}
