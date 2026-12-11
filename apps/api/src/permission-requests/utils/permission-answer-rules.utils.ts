import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import { ANSWERED } from '../permission-requests.constants';
import {
  PermissionAlwaysNotOffered,
  PermissionRequestAnswered,
  PermissionRequestNotFound,
  PermissionRequestNotYours,
  PermissionRequestSessionEnded,
} from '../permission-requests.errors';
import type { PermissionAnswerFacts } from '../permission-requests.interface';

// What an answer to a Permission request is refused on, in this order: a request of no
// organization's, another member's, one answered already, one whose session ended — closed with it,
// or its run no longer running —, Always on a target that names no rule. The write holds the member,
// "pending" and the run running again; read after it matched nothing, these say why.
@Injectable()
export class PermissionAnswerRulesUtils {
  private readonly rules: readonly Rule<PermissionAnswerFacts, DomainError>[] = [
    {
      holds: ({ request }) => request !== null,
      refusal: ({ id }) => new PermissionRequestNotFound(id),
    },
    {
      holds: ({ request, viewer }) => request?.memberId === viewer.memberId,
      refusal: ({ id }) => new PermissionRequestNotYours(id),
    },
    {
      holds: ({ request }) => !ANSWERED[request?.status ?? 'pending'],
      refusal: ({ id }) => new PermissionRequestAnswered(id),
    },
    {
      holds: ({ request }) => request?.status === 'pending' && request.run.status === 'running',
      refusal: ({ id }) => new PermissionRequestSessionEnded(id),
    },
    {
      holds: ({ answer, always }) => answer !== 'always' || always !== null,
      refusal: ({ id }) => new PermissionAlwaysNotOffered(id),
    },
  ];

  refusalOf(facts: PermissionAnswerFacts): DomainError | null {
    return this.rules.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}
