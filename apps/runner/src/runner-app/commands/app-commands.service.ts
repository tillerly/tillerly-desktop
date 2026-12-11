import { Inject, Injectable } from '@nestjs/common';
import { join } from 'node:path';
import { assertNoRefusal } from '../../common/assert';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { RUNNER_CONFIG, RUNNER_HOST } from '../../config/config.constants';
import type { RunnerConfig, RunnerHost } from '../../config/config.interface';
import { LoginItemsRegistry } from '../login/login-items.registry';
import {
  APP_BUNDLE,
  APP_COMMAND,
  APP_UNINSTALL,
  APP_DROPPED_VARIABLES,
  APP_LOG_FILE,
  APP_LOGIN_FLAG,
  APP_SAID,
  APP_VARIABLES,
} from '../runner-app.constants';
import type { AppArguments } from '../runner-app.types';
import { AppBundleUtils } from '../utils/app-bundle.utils';
import { AppLauncher } from './app-launcher.port';

// tillerly-runner app [--url <control plane>] [--login] and app uninstall (D157): the Runner app
// started on its own — the Node that ran the command and its real path given to it, the Runner it
// drives — or removed from login, its launchers with it. The Runner and its service are not
// touched.
@Injectable()
export class AppCommandsService {
  constructor(
    private readonly launcher: AppLauncher,
    private readonly bundle: AppBundleUtils,
    private readonly items: LoginItemsRegistry,
    private readonly optional: OptionalUtils,
    @Inject(RUNNER_HOST) private readonly host: RunnerHost,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {}

  run(args: AppArguments): Promise<string[]> {
    const commands: Readonly<
      Record<typeof APP_COMMAND | typeof APP_UNINSTALL, () => Promise<string[]>>
    > = {
      [APP_COMMAND]: () => this.launch(args),
      [APP_UNINSTALL]: () => this.uninstall(),
    };
    return commands[args.positionals.at(-1) ?? APP_COMMAND]();
  }

  private async launch(args: AppArguments): Promise<string[]> {
    const entry = join(__dirname, APP_BUNDLE.main);
    assertNoRefusal(this.bundle.refusalOf(entry));
    const forwarded = this.optional
      .listOf(args.url)
      .flatMap((url) => ['--url', url])
      .concat(this.optional.itemsWhen(args.login, [APP_LOGIN_FLAG]));
    const environment = Object.fromEntries(
      Object.entries(this.host.environment)
        .filter(([name]) => !APP_DROPPED_VARIABLES.has(name))
        .concat([
          [APP_VARIABLES.node, this.host.node],
          [APP_VARIABLES.script, this.host.script],
        ]),
    );
    await this.launcher.launch(
      entry,
      forwarded,
      environment,
      join(this.config.dataDir, APP_LOG_FILE),
    );
    return [APP_SAID.started];
  }

  private async uninstall(): Promise<string[]> {
    const removed = await this.items.of(this.host.platform, false).remove();
    const said: Readonly<Record<`${boolean}`, string[]>> = {
      true: Array.of<string>(APP_SAID.removed).concat(removed.map((path) => `  ${path}`)),
      false: [APP_SAID.none],
    };
    return said[`${removed.length > 0}`].concat(Array.of<string>(APP_SAID.kept));
  }
}
