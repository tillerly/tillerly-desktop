import { ConsoleLogger } from '@nestjs/common';
import { NEST_START_CONTEXTS } from './common.constants';

// The Runner's terminal: Nest's console, less what Nest says of its own start (NEST_START_CONTEXTS) —
// a member reads the Runner's lines there, its code to pair first. A warning or an error of Nest's
// is still shown. The parameters are ConsoleLogger's, which the framework types loosely.
export class RunnerConsoleLogger extends ConsoleLogger {
  override log(message: unknown, ...optionalParams: unknown[]): void {
    if (NEST_START_CONTEXTS.has(String(optionalParams.at(-1)))) {
      return;
    }
    super.log(message, ...optionalParams);
  }
}
