import { Get, Query } from '@nestjs/common';
import { TenantController } from '../../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../../members/current-member.decorator';
import type { ProjectTicketsQuery, ProjectTicketsView } from './project-tickets.types';
import { projectTicketsQuerySchema } from './project-tickets.validators';
import { ProjectTicketsService } from './project-tickets.service';
import type { CurrentMember } from '../../members/members.interface';

// The tickets of the enabled projects, each read with its Tickets filter: the Builder's list.
@TenantController('project-tickets')
export class ProjectTicketsController {
  constructor(private readonly tickets: ProjectTicketsService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(projectTicketsQuerySchema)) query: ProjectTicketsQuery,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<ProjectTicketsView> {
    return this.tickets.list({ includeDone: query.includeDone === 'true', viewer: member });
  }
}
