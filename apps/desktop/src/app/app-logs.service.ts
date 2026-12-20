import { Injectable } from '@nestjs/common';
import { BehaviorSubject } from 'rxjs';
import { Desktop } from './desktop/desktop.port';
import { MACHINE_PAGE } from './machine/machine.constants';
import type { LogsKind } from './runner-app.types';
import { MachineLogsUtils } from './utils/machine-logs.utils';

// Show the logs, from the tray and Settings › This machine: a file opened by the system, what it said
// kept when it did not open it — the menu and the page say it —; logs read by a command (systemd's
// journal) shown where the page names that command.
@Injectable()
export class AppLogsService {
  readonly notOpened = new BehaviorSubject<string | null>(null);

  private readonly ways: Readonly<Record<LogsKind, (logs: string) => Promise<void>>> = {
    file: (logs) => this.open(logs),
    command: () => this.showCommand(),
  };

  constructor(
    private readonly desktop: Desktop,
    private readonly logs: MachineLogsUtils,
  ) {}

  // The logs where the service keeps them; none before it is installed.
  async show(logs: string | null): Promise<void> {
    if (logs === null) {
      return;
    }
    await this.ways[this.logs.kindOf(logs)](logs);
  }

  private async open(file: string): Promise<void> {
    this.notOpened.next(this.logs.notOpenedOf(await this.desktop.openPath(file)));
  }

  private showCommand(): Promise<void> {
    this.desktop.openDashboard(MACHINE_PAGE);
    return Promise.resolve();
  }
}
