import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import {
  DeactivateYourself,
  MemberAlreadyDeactivated,
  MemberHasLiveWork,
} from '../deactivation.errors';
import type { DeactivationFacts, LiveWorkFacts } from '../deactivation.interface';
import type { LiveWorkView } from '../deactivation.types';

// Whom an admin may deactivate, in the order it is refused: not themselves, and a member still there.
const DEACTIVATION_RULES: readonly Rule<DeactivationFacts, DomainError>[] = [
  {
    holds: ({ viewer, member }) => viewer.memberId !== member.id,
    refusal: () => new DeactivateYourself(),
  },
  {
    holds: ({ member }) => !member.deactivated,
    refusal: ({ member }) => new MemberAlreadyDeactivated(member.name),
  },
];

// Whether each kind of live work is empty: none of it may be left. One row per kind, so a kind
// added to the view does not compile until it is said here.
const LIVE_WORK_EMPTY: Record<keyof LiveWorkView, (work: LiveWorkView) => boolean> = {
  builderTickets: (work) => work.builderTickets.length === 0,
  plans: (work) => work.plans.length === 0,
  sessions: (work) => work.sessions.length === 0,
  openTickets: (work) => work.openTickets === 0,
  openHumanActions: (work) => work.openHumanActions === 0,
};

const LIVE_WORK_RULES: readonly Rule<LiveWorkFacts, DomainError>[] = [
  {
    holds: ({ liveWork }) => Object.values(LIVE_WORK_EMPTY).every((empty) => empty(liveWork)),
    refusal: ({ name }) => new MemberHasLiveWork(name),
  },
];

// Who may be deactivated (D74), as tables of rules: an admin never themselves, a member still there,
// and a member with no live work of any kind. The first rule that does not hold is the refusal.
@Injectable()
export class DeactivationRulesUtils {
  refusalOf(facts: DeactivationFacts): DomainError | null {
    return DEACTIVATION_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  liveWorkRefusalOf(facts: LiveWorkFacts): DomainError | null {
    return LIVE_WORK_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}
