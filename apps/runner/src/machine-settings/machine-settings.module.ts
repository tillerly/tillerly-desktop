import { Module } from '@nestjs/common';
import { MachineSettingsService } from './machine-settings.service';
import { MachineSettingsUtils } from './utils/machine-settings.utils';

// The machine's settings (D176): read by the sessions and the harnesses, written by
// `tillerly-runner config` (ConfigCommandsModule). JsonFileService and RUNNER_CONFIG are global.
@Module({
  providers: [MachineSettingsService, MachineSettingsUtils],
  exports: [MachineSettingsService],
})
export class MachineSettingsModule {}
