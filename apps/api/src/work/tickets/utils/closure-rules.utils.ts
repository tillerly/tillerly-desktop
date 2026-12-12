import { Injectable } from '@nestjs/common';
import type { Rule } from '../../../common/common.interface';
import type { DomainError } from '../../../common/domain-error';
import { CLOSED_PULL_REQUEST_STATES } from '../../work.constants';
import { PullRequestNotClosed } from '../../work.errors';
import type { ClosureFacts } from '../../work.interface';

// Whether a resolver may set its ticket merged or declined: only as its code host says its pull
// request is. The first rule that does not hold refuses.
const RULES: readonly Rule<ClosureFacts, DomainError>[] = [
  {
    holds: ({ pullRequestId, pullRequestState }) =>
      pullRequestId !== null && pullRequestState !== null,
    refusal: ({ key, status }) =>
      new PullRequestNotClosed(key, status, 'it has no pull request on the code host to check'),
  },
  {
    holds: ({ status, pullRequestState }) =>
      pullRequestState !== null && CLOSED_PULL_REQUEST_STATES[pullRequestState] === status,
    refusal: ({ key, status, pullRequestId, pullRequestState }) =>
      new PullRequestNotClosed(
        key,
        status,
        `PR #${pullRequestId} is ${pullRequestState} on the code host`,
      ),
  },
];

// Whether a resolver may set its ticket merged or declined, from its pull request on its project's
// code host: refused `PULL_REQUEST_NOT_CLOSED` with none to read, or one whose state is not that
// status.
@Injectable()
export class ClosureRulesUtils {
  refusalOf(facts: ClosureFacts): DomainError | null {
    return RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}
