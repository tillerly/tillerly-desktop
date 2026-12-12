import { Injectable } from '@nestjs/common';
import type { Rule } from '../../../common/common.interface';
import type { DomainError } from '../../../common/domain-error';
import { TicketBranchHeld } from '../../../work/work.errors';
import { CLOSED_TICKET_STATUSES } from '../../../work/work.constants';
import type { TicketRecord } from '../../../work/work.interface';
import {
  BaseBranchUnknown,
  BranchIsBase,
  BranchIsDestination,
  BranchNotOnCodeHost,
  TicketOpenOnAnotherBranch,
} from '../project-tickets.errors';
import type { StartBranchFacts } from '../project-tickets.interface';

// What an existing branch chosen at Start must be (D136), in the order they are said: a branch of the
// repository on its code host, of a repository whose base branch is known, not that base branch, the destination of no open pull request, and the
// branch of no other open ticket of the organization nor of another active Builder ticket's — whose
// index decides at the claim, Start only saying it first —, and not another branch than the one the
// ticket's own open ticket keeps.
const START_BRANCH_RULES: readonly Rule<StartBranchFacts, DomainError>[] = [
  {
    holds: ({ onCodeHost }) => onCodeHost,
    refusal: ({ branch, projectName }) => new BranchNotOnCodeHost(branch, projectName),
  },
  {
    holds: ({ baseBranch }) => baseBranch !== null,
    refusal: ({ projectName }) => new BaseBranchUnknown(projectName),
  },
  {
    holds: ({ branch, baseBranch }) => branch !== baseBranch,
    refusal: ({ branch }) => new BranchIsBase(branch),
  },
  {
    holds: ({ destinationOf }) => destinationOf.length === 0,
    refusal: ({ branch, destinationOf }) => new BranchIsDestination(branch, destinationOf[0].id),
  },
  {
    holds: ({ key, heldBy }) => heldBy === null || heldBy === key,
    refusal: ({ branch }) => new TicketBranchHeld(branch),
  },
  {
    holds: ({ branch, ownOpenBranch }) => ownOpenBranch === null || ownOpenBranch === branch,
    refusal: ({ key, ownOpenBranch }) => new TicketOpenOnAnotherBranch(key, ownOpenBranch ?? ''),
  },
];

// `StartBranchRulesUtils` (D136): what an existing branch chosen at Start must be — on the code
// host, not the base branch, no open pull request's destination, no other open ticket's —, a rule
// table over `StartBranchFacts`, and the branch a ticket still open keeps.
@Injectable()
export class StartBranchRulesUtils {
  // The branch of a ticket still open, which its next claim keeps; none for a closed one, which a
  // claim takes again on the branch Start gives it.
  openBranchOf(ticket: TicketRecord | null): string | null {
    return ticket && !CLOSED_TICKET_STATUSES.includes(ticket.status) ? ticket.branch : null;
  }

  refusalOf(facts: StartBranchFacts): DomainError | null {
    return START_BRANCH_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}
