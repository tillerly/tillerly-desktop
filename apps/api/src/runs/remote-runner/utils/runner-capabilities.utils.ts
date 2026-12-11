import { Injectable } from '@nestjs/common';
import type { DomainError } from '../../../common/domain-error';
import type { RunJob } from '@tillerly/runner/protocol/runs/runs.interface';
import type { RunnerCapability } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import { RUN_CAPABILITY_NEEDS } from '../remote-runner.constants';
import { RunnerLacksCapability } from '../remote-runner.errors';
import type { RunCapabilityNeed } from '../remote-runner.interface';

// Whether a member's Runner can run a job (D137): the first capability the job needs that its
// hello did not say, refused before the job is handed over — the Runner's own refusal (not_started)
// is the last net, not the first.
@Injectable()
export class RunnerCapabilitiesUtils {
  // The table the rule reads: RUN_CAPABILITY_NEEDS, empty until a mechanism is added after version 2
  // of the channel; a test gives one of its own.
  protected readonly needs: readonly RunCapabilityNeed[] = RUN_CAPABILITY_NEEDS;

  refusalOf(job: RunJob, had: readonly RunnerCapability[]): DomainError | null {
    const missing = this.needs.find(
      ({ capability, neededBy }) => neededBy(job) && !had.includes(capability),
    );
    return missing ? new RunnerLacksCapability(missing.capability) : null;
  }
}
