import { Inject, Injectable } from '@nestjs/common';
import { autoUpdater } from 'electron-updater';
import { Subject } from 'rxjs';
import { APP_OPTIONS } from '../runner-app.constants';
import type { AppOptions, UpdaterEvent } from '../runner-app.types';
import { AppUpdater } from './app-updater.port';

// electron-updater (D181): installed, the feed its build wrote (app-update.yml: tillerly/tillerly-desktop on
// GitHub); not installed, the --update-feed it was given, development's or the tests', and none
// otherwise — electron-updater skips a check of an application not installed. It downloads only when
// asked and installs only at Restart to update: never at a quit by itself. Its log is not
// written: what it says is told as events.
@Injectable()
export class ElectronAppUpdater extends AppUpdater {
  private readonly told = new Subject<UpdaterEvent>();
  readonly events = this.told.asObservable();

  constructor(@Inject(APP_OPTIONS) options: AppOptions) {
    super();
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.logger = null;
    if (options.updateFeed !== null) {
      autoUpdater.forceDevUpdateConfig = true;
      autoUpdater.setFeedURL({ provider: 'generic', url: options.updateFeed });
    }
    autoUpdater.on('update-available', (info) =>
      this.told.next({ kind: 'available', version: info.version }),
    );
    autoUpdater.on('update-not-available', () => this.told.next({ kind: 'none' }));
    autoUpdater.on('download-progress', (progress) =>
      this.told.next({ kind: 'progress', percent: Math.floor(progress.percent) }),
    );
    autoUpdater.on('update-downloaded', (info) =>
      this.told.next({ kind: 'downloaded', version: info.version }),
    );
    autoUpdater.on('error', () => this.told.next({ kind: 'failed' }));
  }

  async check(): Promise<void> {
    await autoUpdater.checkForUpdates();
  }

  async download(): Promise<void> {
    await autoUpdater.downloadUpdate();
  }

  install(): void {
    autoUpdater.quitAndInstall();
  }
}
