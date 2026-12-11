import { Injectable } from '@nestjs/common';
import type { ActorType } from '../actors/actors.types';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { SessionPolicyGrants } from './policies.interface';
import { PolicyRepository } from './policy.repository';

// What other modules read of a member's Policy: the run planner, what an agent's session gets of it.
@Injectable()
export class PolicyQueriesService {
  constructor(private readonly policies: PolicyRepository) {}

  forSession(owner: OwnerRef, agent: ActorType): Promise<SessionPolicyGrants> {
    return this.policies.forAgent(owner, agent);
  }
}
