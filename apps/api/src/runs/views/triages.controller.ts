import { Delete, Get, HttpCode, Param, Query } from '@nestjs/common';
import { TenantController } from '../../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { RunsService } from './runs.service';
import type { ListTriagesQuery, TriageRunView } from './views.types';
import { listTriagesQuerySchema } from './views.validators';
import { CurrentMemberOf } from '../../members/current-member.decorator';
import type { CurrentMember } from '../../members/members.interface';
import type { Page } from '../../common/common.types';

// The Triage page: its sessions, newest first, and the deletion of one that ended.
@TenantController('triages')
export class TriagesController {
  constructor(private readonly runs: RunsService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(listTriagesQuerySchema)) query: ListTriagesQuery,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<Page<TriageRunView>> {
    return this.runs.triages(member, query);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string, @CurrentMemberOf() member: CurrentMember): Promise<void> {
    return this.runs.removeTriage(member, id);
  }
}
