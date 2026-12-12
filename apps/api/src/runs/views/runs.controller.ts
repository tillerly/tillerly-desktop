import { Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { TenantController } from '../../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { RunQueueService } from '../queue/run-queue.service';
import { RunsService } from './runs.service';
import { RunViewsRepository } from './run-views.repository';
import type {
  ListRunsQuery,
  LogsQuery,
  CostTotals,
  RunDetailView,
  RunLogView,
  RunView,
} from './views.types';
import { listRunsQuerySchema, logsQuerySchema } from './views.validators';
import { CurrentMemberOf } from '../../members/current-member.decorator';
import type { CurrentMember } from '../../members/members.interface';
import type { Page } from '../../common/common.types';

// The sessions' routes of the dashboard: the list, what they cost, one session, its log and its
// cancel.
//
// The log is the repository's read as it is: nothing is decided on it.
@TenantController('runs')
export class RunsController {
  constructor(
    private readonly runs: RunsService,
    private readonly views: RunViewsRepository,
    private readonly queue: RunQueueService,
  ) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(listRunsQuerySchema)) query: ListRunsQuery,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<Page<RunView>> {
    return this.runs.list(member, query);
  }

  // Declared before ':id', which would otherwise read "costs" as the id of a run.
  @Get('costs')
  costs(@CurrentMemberOf() member: CurrentMember): Promise<CostTotals> {
    return this.runs.costTotals(member);
  }

  @Get(':id')
  get(@Param('id') id: string, @CurrentMemberOf() member: CurrentMember): Promise<RunDetailView> {
    return this.runs.get(member, id);
  }

  @Get(':id/logs')
  logs(
    @Param('id') id: string,
    @Query(new ZodValidationPipe(logsQuerySchema)) query: LogsQuery,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<RunLogView[]> {
    return this.views.logs(member, { runId: id, afterSeq: query.afterSeq, limit: query.limit });
  }

  @Post(':id/cancel')
  @HttpCode(204)
  cancel(@Param('id') id: string, @CurrentMemberOf() member: CurrentMember): Promise<void> {
    return this.queue.cancelOwn(member, id);
  }
}
