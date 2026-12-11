import { Module } from '@nestjs/common';
import { RunnerCommonModule } from '../../common/runner-common.module';
import { RunnerConfigModule } from '../../config/config.module';
import { loadRunnerHost } from '../../config/runner-config';
import { RUNNER_HOST } from '../../config/config.constants';
import { LoginItemsModule } from '../login/login-items.module';
import { AppBundleUtils } from '../utils/app-bundle.utils';
import { AppCommandsService } from './app-commands.service';
import { AppLauncher } from './app-launcher.port';
import { ElectronAppLauncher } from './electron-app-launcher.adapter';

// tillerly-runner app and app uninstall, in an application of their own (runner/main.ts), as the
// service's commands are: nothing of the Runner starts.
@Module({
  imports: [RunnerCommonModule, RunnerConfigModule, LoginItemsModule],
  providers: [
    { provide: RUNNER_HOST, useFactory: loadRunnerHost },
    { provide: AppLauncher, useClass: ElectronAppLauncher },
    AppBundleUtils,
    AppCommandsService,
  ],
})
export class AppCommandsModule {}
