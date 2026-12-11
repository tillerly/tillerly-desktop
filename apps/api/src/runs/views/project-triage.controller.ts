import { Param, Post } from '@nestjs/common';
import { TenantController } from '../../tenants/tenant-controller.decorator';
import { CurrentMemberOf } from '../../members/current-member.decorator';
import type { CurrentMember } from '../../members/members.interface';
import { RunQueueService } from '../queue/run-queue.service';
import type { QueuedRunView } from '../runs.types';

// Run triage on a project: a run of the triage, queued by hand.
// Under projects/ because it is a project's action; the queue that holds it is this module's.
@TenantController('projects')
export class ProjectTriageController {
  constructor(private readonly queue: RunQueueService) {}

  @Post(':id/triage')
  runTriage(
    @Param('id') id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<QueuedRunView> {
    return this.queue.enqueueTriage(id, member);
  }
}
