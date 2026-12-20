import { Module } from '@nestjs/common';
import { RunnerCommonModule } from '../common/runner-common.module';
import { RunnerConfigModule } from '../config/config.module';
import { HarnessAdaptersModule } from '../harnesses/harness-adapters.module';
import { ConfigCommandsService } from './config-commands.service';
import { MachineSettingsService } from './machine-settings.service';
import { CacheFolderUtils } from './utils/cache-folder.utils';
import { MachineSettingsUtils } from './utils/machine-settings.utils';

// tillerly-runner config, in an application of its own (main.ts): no pairing, no connection, no
// server — the machine's settings and the harnesses this Runner runs, whose keys name their paths.
@Module({
  imports: [RunnerCommonModule, RunnerConfigModule, HarnessAdaptersModule],
  providers: [
    MachineSettingsService,
    MachineSettingsUtils,
    CacheFolderUtils,
    ConfigCommandsService,
  ],
})
export class ConfigCommandsModule {}
