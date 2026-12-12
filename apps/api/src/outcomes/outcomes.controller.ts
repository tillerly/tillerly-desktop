import { Get, Query } from '@nestjs/common';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import { OutcomesService } from './outcomes.service';
import type { OutcomesQuery, OutcomesView } from './outcomes.types';
import { outcomesQuerySchema } from './outcomes.validators';

// GET /api/tenants/:tenantId/outcomes (D149, D174): the organization's, a team's or a member's
// figures over any day to any day in the viewer's time zone, beside the previous period, as far as
// the viewer may read them.
@TenantController('outcomes')
export class OutcomesController {
  constructor(private readonly outcomes: OutcomesService) {}

  @Get()
  get(
    @CurrentMemberOf() member: CurrentMember,
    @Query(new ZodValidationPipe(outcomesQuerySchema)) query: OutcomesQuery,
  ): Promise<OutcomesView> {
    return this.outcomes.get(member, query);
  }
}
