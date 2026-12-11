import type { LoginProgram } from '../runner-app.interface';

// What starts the Runner app at its member's login and finds it again after Quit (D157),
// one per platform (LoginItemsRegistry): a launchd agent and an application of ~/Applications on
// macOS, an autostart entry and an entry of the applications' menu on Linux.
export abstract class LoginItems {
  abstract readonly platform: NodeJS.Platform;

  // Whether they are Tillerly Desktop installed's, or those of the application tillerly-runner
  // app starts from a Node of npm or of the repository.
  abstract readonly packaged: boolean;

  // Writes them, again when they are there: each start of the app, and an update, records the Node
  // and the path that run it now — a Node changed since (nvm) would leave them starting nothing.
  abstract write(program: LoginProgram): Promise<void>;

  // Removes them (tillerly-runner app uninstall): the paths that were there.
  abstract remove(): Promise<string[]>;
}
