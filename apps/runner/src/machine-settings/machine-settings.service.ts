import { Inject, Injectable } from '@nestjs/common';
import { existsSync } from 'node:fs';
import { assertNoRefusal } from '../common/assert';
import { JsonFileService } from '../common/json-file.service';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { MachineSettingsUtils } from './utils/machine-settings.utils';
import type { MachineSettings } from '../protocol/machine-settings/machine-settings.types';
import { machineSettingsSchema } from '../protocol/machine-settings/machine-settings.validators';

// The machine's settings (D176): <dataDir>/runner/settings.json, `0600` in a `0700` folder,
// written by the Runner only — `tillerly-runner config`, typed in a terminal or run by Tillerly Desktop for
// Settings › This machine (D206) —, read at each job and each check, so that a change applies to
// the next. What a person's machine says of itself, which no job and no answer of the control plane
// changes: the harness's path, the caches a session writes, the folders it never reads, the
// variables it is given.
@Injectable()
export class MachineSettingsService {
  constructor(
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    private readonly files: JsonFileService,
    private readonly settings: MachineSettingsUtils,
  ) {}

  // None written: nothing named, nothing added. A file there but not of its shape is refused, never
  // read as none: it may deny folders.
  read(): MachineSettings {
    const path = this.config.machineSettingsPath;
    const read = this.files.read(path, machineSettingsSchema);
    assertNoRefusal(this.settings.unreadableOf(read, existsSync(path), path));
    return read ?? this.settings.none();
  }

  write(settings: MachineSettings): Promise<void> {
    return this.files.write(this.config.machineSettingsPath, machineSettingsSchema.parse(settings));
  }
}
