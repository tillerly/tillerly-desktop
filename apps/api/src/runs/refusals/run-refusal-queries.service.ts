import { Injectable } from '@nestjs/common';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { RunRefusals, RunRefusalsQuery } from './refusals.interface';
import { RunRefusalRepository } from './run-refusal.repository';

// What other modules read of what a member's sessions were refused: the Policy's page, what a rule
// can allow (D155).
@Injectable()
export class RunRefusalQueriesService {
  constructor(private readonly refusals: RunRefusalRepository) {}

  of(owner: OwnerRef, query: RunRefusalsQuery): Promise<RunRefusals> {
    return this.refusals.of(owner, query);
  }
}
