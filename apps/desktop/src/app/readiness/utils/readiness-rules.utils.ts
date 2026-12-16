import { Injectable } from '@nestjs/common';
import { BUSY_HOLDS, READINESS_MOVES } from '../readiness.constants';
import type { RepairFacts, RepairRule, StandingFacts, StandingRule } from '../readiness.interface';
import type { Readiness, ReadinessStep, Repair, Standing } from '../readiness.types';

// The rules of this machine's readiness (D205), each a table, the first row that holds: how its Runner
// stands, where a step takes it, and what repairs it.
@Injectable()
export class ReadinessRulesUtils {
  // A Runner that runs sessions is never counted silent: repairing it would end them.
  private readonly standings: readonly StandingRule[] = [
    { holds: (facts) => !facts.here, standing: 'held' },
    { holds: (facts) => facts.status?.connection === 'online', standing: 'answering' },
    { holds: (facts) => !facts.apiReady || !facts.signedIn, standing: 'held' },
    { holds: (facts) => (facts.status?.sessions.length ?? 0) > 0, standing: 'held' },
    { holds: (facts) => facts.busy !== null && BUSY_HOLDS[facts.busy], standing: 'held' },
  ];

  // A pairing made with an API this machine no longer has — its folder removed, another port — never
  // answers: it is made again.
  private readonly repairs: readonly RepairRule[] = [
    { holds: ({ service }) => service === null || !service.paired, repair: 'pair' },
    {
      holds: ({ service, controlPlane }) => service?.controlPlane !== controlPlane,
      repair: 'pair_anew',
    },
    { holds: ({ service }) => service?.installed === false, repair: 'install' },
  ];

  standingOf(facts: StandingFacts): Standing {
    return this.standings.find((rule) => rule.holds(facts))?.standing ?? 'silent';
  }

  nextOf(from: Readiness, step: ReadinessStep): Readiness {
    return READINESS_MOVES[from][step] ?? from;
  }

  repairOf(facts: RepairFacts): Repair {
    return this.repairs.find((rule) => rule.holds(facts))?.repair ?? 'write_again';
  }
}
