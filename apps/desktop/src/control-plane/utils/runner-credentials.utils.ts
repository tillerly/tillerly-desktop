import { Inject, Injectable } from '@nestjs/common';
import { rm } from 'node:fs/promises';
import { JsonFileService } from '../../common/json-file.service';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import { forgottenPathOf } from '../../config/runner-config';
import type { RunnerCredentials } from '@tillerly/runner/protocol/control/control.types';
import { runnerCredentialsSchema } from '@tillerly/runner/protocol/control/control.validators';

// The Runner's pairing on this machine (D71): the control plane's URL and the token it was given,
// in <dataDir>/runner/credentials.json, readable by the user only. Written once its member approved
// its pairing code (RunnerPairingService), read before every request, and removed when the control
// plane says the Runner was revoked, or that its token is no Runner's; that a pairing was forgotten is
// kept beside it, which tells a machine unpaired from one never paired (D180).
@Injectable()
export class RunnerCredentialsUtils {
  constructor(
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    private readonly files: JsonFileService,
  ) {}

  get path(): string {
    return this.config.credentialsPath;
  }

  read(): RunnerCredentials | null {
    return this.files.read(this.path, runnerCredentialsSchema);
  }

  write(credentials: RunnerCredentials): Promise<void> {
    return this.files.write(this.path, credentials);
  }

  // Kept as forgotten first, so that a machine unpaired never reads as one never paired; the
  // credentials go even when that could not be written.
  async remove(): Promise<void> {
    await this.files
      .write(forgottenPathOf(this.path), { forgottenAt: new Date().toISOString() })
      .finally(() => rm(this.path, { force: true }));
  }
}
