import { Inject, Injectable } from '@nestjs/common';
import { rm } from 'node:fs/promises';
import { JsonFileService } from '../../common/json-file.service';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import type { RunnerCredentials } from '@tillerly/runner/protocol/control/control.types';
import { runnerCredentialsSchema } from '@tillerly/runner/protocol/control/control.validators';

// The Runner's pairing on this machine (D71): the control plane's URL and the token it was given,
// in <dataDir>/runner/credentials.json, readable by the user only. Written once its member approved
// its pairing code (RunnerPairingService), read before every request, and removed when the control
// plane says the Runner was revoked, or that its token is no Runner's.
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

  async remove(): Promise<void> {
    await rm(this.path, { force: true });
  }
}
