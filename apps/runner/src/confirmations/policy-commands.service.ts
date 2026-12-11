import { Injectable } from '@nestjs/common';
import type { PolicyArguments } from './confirmations.types';
import { MachineConfirmationsService } from './machine-confirmations.service';
import { ConfirmationLinesUtils } from './utils/confirmation-lines.utils';

// tillerly-runner policy confirm [--secret NAME] '<command>' (D160): on a machine with no Runner
// app, a line of its member's Policy confirmed from a terminal, kept as the app's are. What it did,
// printed.
@Injectable()
export class PolicyCommandsService {
  constructor(
    private readonly confirmations: MachineConfirmationsService,
    private readonly lines: ConfirmationLinesUtils,
  ) {}

  async run({ positionals: [, , command], secret }: PolicyArguments): Promise<string[]> {
    const line = { variable: secret, command };
    await this.confirmations.confirm(line);
    return [`Confirmed on this machine: ${this.lines.saidOf(line)}`];
  }
}
