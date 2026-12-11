import { Injectable } from '@nestjs/common';
import { LOGIN_HAS_PLAN } from '@tillerly/runner/protocol/harnesses/harnesses.constants';
import type { HarnessUsageFacts, HarnessUsageSourceRule } from '../harnesses.interface';
import type { HarnessUsageSource } from '../harnesses.types';

// Where a harness's usage view comes from.
@Injectable()
export class HarnessUsageUtils {
  // The first that holds: a login with no plan (an API key, billed per token), whatever was read
  // before; a harness that cannot tell its usage; else what the member's Runner read.
  private readonly rules: readonly HarnessUsageSourceRule[] = [
    { holds: ({ authMode }) => !LOGIN_HAS_PLAN[authMode], source: 'api_key' },
    { holds: ({ readable }) => !readable, source: 'unsupported' },
  ];

  sourceOf(facts: HarnessUsageFacts): HarnessUsageSource {
    return this.rules.find((rule) => rule.holds(facts))?.source ?? 'read';
  }
}
