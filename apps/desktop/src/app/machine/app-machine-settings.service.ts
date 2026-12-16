import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { CONFIG_SHOW } from '@tillerly/runner/protocol/machine-settings/machine-settings.constants';
import type { MachineSettings } from '@tillerly/runner/protocol/machine-settings/machine-settings.types';
import { BehaviorSubject } from 'rxjs';
import { RunnerCli } from '../runner-cli/runner-cli.port';
import type { ConfigAnswer } from './machine.interface';

// The machine's settings as the application knows them (D206): asked of the Runner's `config` command at
// the start and answered by each change of them, never read from their file, which is the Runner's (D176).
// Null until read; a command that answers none keeps what was known.
@Injectable()
export class AppMachineSettingsService implements OnApplicationBootstrap {
  private readonly logger = new Logger('RunnerApp');
  readonly settings = new BehaviorSubject<MachineSettings | null>(null);

  constructor(private readonly cli: RunnerCli) {}

  onApplicationBootstrap(): void {
    void this.run([CONFIG_SHOW]);
  }

  async run(words: readonly string[]): Promise<ConfigAnswer> {
    const answer = await this.cli.config(words);
    this.settings.next(answer.settings ?? this.settings.value);
    [answer]
      .filter(({ ok }) => !ok)
      .forEach(({ said }) => this.logger.warn(`The machine's settings: ${said}`));
    return answer;
  }
}
