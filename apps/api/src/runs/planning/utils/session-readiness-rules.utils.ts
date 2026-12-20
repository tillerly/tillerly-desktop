import { Injectable } from '@nestjs/common';
import { NO_DEFAULT_MODEL } from '../planning.constants';
import type { Blocked, PreparationFacts, PreparationRule } from '../planning.interface';
import { BlockedUtils } from './blocked.utils';
import { RunOwnerRulesUtils } from './run-owner-rules.utils';

// Whether a queued run can start, in the order it is told: the first row that finds a blocker
// decides, and the facts a row reads are read only when it is reached (PreparationFacts). Whose the
// session is comes first, before anything is prepared; then what it works on (its target's own rows:
// ProjectTargetRulesUtils, the plan of a planner or a publisher); then what every run needs — its
// owner's Runner (D55), their harness ready (D57, D73) with its model, the session's connectors
// (D30, D32); then its prompt's settings, and last whether the harness guarantees its policy.
@Injectable()
export class SessionReadinessRulesUtils {
  constructor(
    private readonly blocked: BlockedUtils,
    private readonly ownerRules: RunOwnerRulesUtils,
  ) {}

  private readonly rules: readonly PreparationRule[] = [
    {
      blockerOf: async ({ run, teamRuleHolds }) =>
        this.ownerRules.blockerOf({ run, teamRuleHolds: await teamRuleHolds() }),
    },
    { blockerOf: async ({ target }) => this.blocked.blockerIn(await target()) },
    { blockerOf: async ({ waiting }) => this.blocked.runner(await waiting()) },
    {
      blockerOf: async ({ harness }) => {
        const readiness = await harness();
        return readiness.ok ? null : this.blocked.of(readiness.message);
      },
    },
    {
      blockerOf: async ({ harness }) =>
        (await harness()).defaultModelKey ? null : this.blocked.of(NO_DEFAULT_MODEL),
    },
    {
      blockerOf: async ({ connectors }) =>
        this.blocked.because((await connectors()).blockers.join(' · ') || null),
    },
    {
      blockerOf: async ({ readyTarget }) => {
        const { missing } = (await readyTarget()).prompt;
        return missing.length > 0
          ? this.blocked.of(`The prompt needs these settings: ${missing.join(', ')}`)
          : null;
      },
    },
    { blockerOf: async ({ policyRefusal }) => this.blocked.because(await policyRefusal()) },
  ];

  // The first row that blocks the run, each read after the one before it held; null when none does.
  blockerOf(facts: PreparationFacts): Promise<Blocked | null> {
    return this.rules.reduce<Promise<Blocked | null>>(
      async (found, rule) => (await found) ?? rule.blockerOf(facts),
      Promise.resolve(null),
    );
  }
}
