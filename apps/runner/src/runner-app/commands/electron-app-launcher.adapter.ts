import { Injectable } from '@nestjs/common';
import { spawn } from 'node:child_process';
import { mkdir, open } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { electronPathSchema } from '../runner-app.validators';
import { AppLauncher } from './app-launcher.port';

// Electron as npm installed it with the Runner: its package answers the binary's path — and
// downloads the binary the first time, saying so on the terminal, so that a Runner installed on a
// machine with no desktop never downloads it. Started detached, never a shell; its output appended to
// the app's log, the user's only.
@Injectable()
export class ElectronAppLauncher extends AppLauncher {
  async launch(
    entry: string,
    args: readonly string[],
    environment: NodeJS.ProcessEnv,
    log: string,
  ): Promise<void> {
    const electron = electronPathSchema.parse(createRequire(__filename)('electron'));
    await mkdir(dirname(log), { recursive: true, mode: 0o700 });
    const output = await open(log, 'a', 0o600);
    const child = spawn(electron, [entry].concat(args), {
      env: environment,
      detached: true,
      stdio: ['ignore', output.fd, output.fd],
    });
    // Started, or not — no such binary, not one of this machine —: the command says which.
    await new Promise<void>((resolve, reject) => {
      child.once('spawn', resolve);
      child.once('error', reject);
    }).finally(() => output.close());
    child.unref();
  }
}
