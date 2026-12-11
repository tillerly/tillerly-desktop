import { Injectable } from '@nestjs/common';
import { MachineSettingsService } from '../machine-settings/machine-settings.service';
import { HarnessBinaries } from './harness-binaries.port';
import { HarnessAdapters } from './harness-adapters';

// The CLI of a harness on this machine (D176): the path the machine's settings name for it, else
// the one the adapter finds itself. Never a path of the control plane's: `GET /api/runner/configuration`
// still carries the Harness page's `binaryPath`, which the Runner no longer reads.
@Injectable()
export class ConfiguredHarnessBinaries extends HarnessBinaries {
  constructor(
    private readonly settings: MachineSettingsService,
    private readonly registry: HarnessAdapters,
  ) {
    super();
  }

  find(key: string): Promise<string | null> {
    return this.registry.get(key).resolveBinary(this.settings.read().harnessPaths[key] ?? null);
  }
}
