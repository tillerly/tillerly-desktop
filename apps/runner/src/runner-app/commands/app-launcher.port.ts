// What starts the Runner app from tillerly-runner app (D157): Electron, the binary its package
// downloads the first time it is asked for, started on its own with the app's main process, its output
// to the app's log.
export abstract class AppLauncher {
  abstract launch(
    entry: string,
    args: readonly string[],
    environment: NodeJS.ProcessEnv,
    log: string,
  ): Promise<void>;
}
