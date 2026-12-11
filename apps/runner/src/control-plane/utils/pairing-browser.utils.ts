import { Inject, Injectable } from '@nestjs/common';
import { EnvironmentUtils } from '../../common/utils/environment.utils';
import { ProcessUtils } from '../../common/utils/process.utils';
import { RUNNER_START_OPTIONS } from '../../config/config.constants';
import type { RunnerStartOptions } from '../../config/config.interface';
import {
  BROWSER_COMMANDS,
  BROWSER_ENVIRONMENT,
  BROWSER_OPENS_WHEN,
  DISPLAY_VARIABLES,
} from '../control-plane.constants';
import type { BrowserFacts } from '../control-plane.interface';

// The browser opened on a pairing's link (D77), once per code (RunnerPairingService), when this
// terminal can (BROWSER_OPENS_WHEN): the member approves the Runner on the page it opens. Nothing is
// waited for, and a failure — no such command, no desktop — leaves the printed link, as before.
@Injectable()
export class PairingBrowserUtils {
  constructor(
    private readonly processes: ProcessUtils,
    private readonly environment: EnvironmentUtils,
    @Inject(RUNNER_START_OPTIONS) private readonly options: RunnerStartOptions,
  ) {}

  open(link: string): void {
    const command = this.commandFor(this.factsOf(link));
    if (command === null) {
      return;
    }
    this.processes.launch(command, [link], this.environment.only(process.env, BROWSER_ENVIRONMENT));
  }

  // The command that opens the link, or null when it is not to be opened.
  commandFor(facts: BrowserFacts): string | null {
    return BROWSER_OPENS_WHEN.every((holds) => holds(facts))
      ? (BROWSER_COMMANDS[facts.platform] ?? null)
      : null;
  }

  private factsOf(link: string): BrowserFacts {
    return {
      browser: this.options.browser,
      interactive: process.stdout.isTTY === true,
      platform: process.platform,
      display: DISPLAY_VARIABLES.some((name) => Boolean(process.env[name])),
      link,
    };
  }
}
