import { Module } from '@nestjs/common';
import { ControlPlaneModule } from '../control-plane/control-plane.module';
import { MachineSettingsModule } from '../machine-settings/machine-settings.module';
import { ConfiguredHarnessBinaries } from './configured-harness-binaries.adapter';
import { HarnessAdaptersModule } from './harness-adapters.module';
import { HarnessBinaries } from './harness-binaries.port';
import { RunnerHarnessesService } from './runner-harnesses.service';
import { HarnessReportBoundsUtils } from './utils/harness-report-bounds.utils';

// The harnesses on this Runner's machine: their adapters (HarnessAdaptersModule), where each CLI is —
// the path the machine's settings name (D176), else the adapter's own detection — and what it
// reports of them and of the plan usage.
@Module({
  imports: [HarnessAdaptersModule, ControlPlaneModule, MachineSettingsModule],
  providers: [
    { provide: HarnessBinaries, useClass: ConfiguredHarnessBinaries },
    RunnerHarnessesService,
    HarnessReportBoundsUtils,
  ],
  exports: [HarnessAdaptersModule, HarnessBinaries, RunnerHarnessesService],
})
export class HarnessesModule {}
