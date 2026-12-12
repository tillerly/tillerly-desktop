import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import { PasswordLinkForDeactivated, PasswordLinkForYourself } from '../password-links.errors';
import type {
  MemberPasswordLinkFacts,
  PlatformPasswordLinkFacts,
} from '../password-links.interface';

// For whom an organization admin makes a password link, in the order it is refused: any member of
// their organization, an admin too, but themselves — who change theirs giving the current one — and a
// deactivated one, who signs in no more.
const MEMBER_LINK_RULES: readonly Rule<MemberPasswordLinkFacts, DomainError>[] = [
  {
    holds: ({ admin, member }) => admin.memberId !== member.id,
    refusal: () => new PasswordLinkForYourself(),
  },
  {
    holds: ({ member }) => !member.deactivated,
    refusal: ({ member }) => new PasswordLinkForDeactivated(member.name),
  },
];

// For whom a super admin makes a password link: anyone of the organization still
// there, an admin or a member.
const PLATFORM_LINK_RULES: readonly Rule<PlatformPasswordLinkFacts, DomainError>[] = [
  {
    holds: ({ member }) => !member.deactivated,
    refusal: ({ member }) => new PasswordLinkForDeactivated(member.name),
  },
];

// For whom a password link is made (D115, D116), as tables of rules: an organization admin's and a
// super admin's. The first rule that does not hold is the refusal.
@Injectable()
export class PasswordLinkRulesUtils {
  platformRefusalOf(facts: PlatformPasswordLinkFacts): DomainError | null {
    return PLATFORM_LINK_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  memberRefusalOf(facts: MemberPasswordLinkFacts): DomainError | null {
    return MEMBER_LINK_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}
