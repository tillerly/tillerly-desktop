import { Injectable } from '@nestjs/common';
import { Desktop } from '../desktop/desktop.port';
import type { LoginProgram } from '../runner-app.interface';
import { LoginItems } from './login-items.port';

// Tillerly Desktop installed on macOS: Electron's own login item opens the application at the
// person's login — its binary is the application's, so nothing of ours records a Node or a path.
// After Quit, the application is found where it was installed: no launcher is written.
@Injectable()
export class ElectronLoginItems extends LoginItems {
  readonly platform = 'darwin';
  readonly packaged = true;

  constructor(private readonly desktop: Desktop) {
    super();
  }

  write(_program: LoginProgram): Promise<void> {
    this.desktop.openAtLogin(true);
    return Promise.resolve();
  }

  remove(): Promise<string[]> {
    this.desktop.openAtLogin(false);
    return Promise.resolve([]);
  }
}
