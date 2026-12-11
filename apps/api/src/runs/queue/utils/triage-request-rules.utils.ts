import { Injectable } from '@nestjs/common';
import type { Rule } from '../../../common/common.interface';
import type { DomainError } from '../../../common/domain-error';
import { TriageProjectOff, TriageWithoutLogs } from '../../runs.errors';
import type { TriageRequestFacts } from '../queue.interface';

// Whether a project's triage may be queued by hand: the first rule that does not hold is the
// refusal. That none is queued or running already is the database's to say.
@Injectable()
export class TriageRequestRulesUtils {
  private readonly rules: readonly Rule<TriageRequestFacts, DomainError>[] = [
    { holds: ({ enabled }) => enabled, refusal: ({ name }) => new TriageProjectOff(name) },
    { holds: ({ hasLogs }) => hasLogs, refusal: ({ name }) => new TriageWithoutLogs(name) },
  ];

  refusalOf(facts: TriageRequestFacts): DomainError | null {
    return this.rules.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}
