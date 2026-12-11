import { Injectable } from '@nestjs/common';
import { BuilderService } from '../builder/builder.service';
import { MembersService } from '../members/members.service';
import { ProjectQueriesService } from '../projects/project-queries.service';
import { RunnersService } from '../runners/runners.service';
import { RunQueriesService } from '../runs/views/run-queries.service';
import { COST_WEEK_MS } from '../runs/views/views.constants';
import type { TenantRef } from '../tenancy/tenancy.interface';
import { MemberActivityMapper } from './member-activity.mapper';
import type { MemberActivityView } from './member-activity.types';

// What every member of the organization is doing: composed from the modules that own
// each fact, as Deactivation composes the live work, since Members is imported by all of them. One
// read per fact for the whole organization, whatever its size (D122).
@Injectable()
export class MemberActivityService {
  constructor(
    private readonly members: MembersService,
    private readonly runners: RunnersService,
    private readonly projects: ProjectQueriesService,
    private readonly builder: BuilderService,
    private readonly runs: RunQueriesService,
    private readonly mapper: MemberActivityMapper,
  ) {}

  // The cost is of the sessions that finished in the last 7 days, the window of the Cost of Settings ›
  // Harness.
  async list(tenant: TenantRef, now = new Date()): Promise<MemberActivityView[]> {
    const [members, runners, enabledProjects, activeBuilderTickets, costsLast7Days] =
      await Promise.all([
        this.members.list(tenant),
        this.runners.ofMembers(tenant),
        this.projects.countEnabledOfMembers(tenant),
        this.builder.countActiveOfMembers(tenant),
        this.runs.costSinceOfMembers(tenant, new Date(now.getTime() - COST_WEEK_MS)),
      ]);
    return this.mapper.toViews({
      members,
      runners,
      enabledProjects,
      activeBuilderTickets,
      costsLast7Days,
    });
  }
}
