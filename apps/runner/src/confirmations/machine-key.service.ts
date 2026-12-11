import { Inject, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { assertNoRefusal } from '../common/assert';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { MACHINE_KEY_BYTES } from './confirmations.constants';
import { fileThereErrorSchema } from './confirmations.validators';
import { ConfirmationLinesUtils } from './utils/confirmation-lines.utils';

// The machine key (D176): 32 random bytes in <dataDir>/runner/machine.key (0600, in a 0700
// folder), made at its first use and never sent, so that a confirmation's pairing is a secret of the
// machine's — the control plane knows the URL and the token, never this. Made once by whichever of the
// Runner and `tillerly-runner policy confirm` asks first (an exclusive create: the other reads it),
// then kept in memory.
@Injectable()
export class MachineKeyService {
  private key: Buffer | null = null;

  constructor(
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    private readonly lines: ConfirmationLinesUtils,
  ) {}

  read(): Buffer {
    this.key = this.key ?? this.loaded();
    return this.key;
  }

  private loaded(): Buffer {
    const path = this.config.machineKeyPath;
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.made(path);
    const key = readFileSync(path);
    assertNoRefusal(this.lines.keyRefusalOf(key, path));
    return key;
  }

  // The key written when there is none; one there already is kept as it is.
  private made(path: string): void {
    try {
      writeFileSync(path, randomBytes(MACHINE_KEY_BYTES), { flag: 'wx', mode: 0o600 });
    } catch (error: unknown) {
      if (!fileThereErrorSchema.safeParse(error).success) throw error;
    }
  }
}
