import type { LoginProgram } from '../runner-app.interface';

// What starts Tillerly Desktop at its member's login and finds it again after Quit (D157),
// one per platform (LoginItemsRegistry): a launchd agent and an application of ~/Applications on
// macOS, an autostart entry and an entry of the applications' menu on Linux.
export abstract class LoginItems {
  abstract readonly platform: NodeJS.Platform;

  // Whether they are Tillerly Desktop installed's, or those of the application started from the
  // repository.
  abstract readonly packaged: boolean;

  // Writes them, again when they are there: each start of the app, and an update, records the binary
  // and the bundle that run it now — one moved since would leave them starting nothing.
  abstract write(program: LoginProgram): Promise<void>;
}
