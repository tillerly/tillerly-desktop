import { Injectable } from '@nestjs/common';
import type { MemberFigure, OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import { ProjectRepository } from './project.repository';
import type { ProjectRecord } from './projects.interface';

// What the other modules read of the members' projects, as they are stored: Planning the projects a
// plan may name, a Reassign the projects of the members it moves work between, the worktrees the
// projects whose clones they list, the alerts how many are enabled. A module never reads another's
// repository, so the reads are gathered here and ProjectsService keeps the Projects page's use cases.
@Injectable()
export class ProjectQueriesService {
  constructor(private readonly projects: ProjectRepository) {}

  // Every project of the member the dashboard shows, enabled or not, in the folder or not. Read
  // in the transaction open in the call.
  async records(owner: OwnerRef): Promise<ProjectRecord[]> {
    return this.projects.shown(owner);
  }

  // The projects of several members the dashboard shows, in one read: what the Reassign dialog checks
  // each member who can take the work against.
  async recordsOfMembers(
    tenant: TenantRef,
    memberIds: readonly string[],
  ): Promise<ProjectRecord[]> {
    return this.projects.shownOfMembers(tenant, memberIds);
  }

  // Every project of the member, the ones the dashboard does not show too (D66): what a Reassign
  // reads the repositories of the work it moves from. Read in the transaction open in the call.
  async allRecords(owner: OwnerRef): Promise<ProjectRecord[]> {
    return this.projects.all(owner);
  }

  async countEnabled(owner: OwnerRef): Promise<number> {
    return this.projects.countEnabled(owner);
  }

  // How many each member of the organization has enabled: Settings › Teams.
  async countEnabledOfMembers(tenant: TenantRef): Promise<MemberFigure[]> {
    return this.projects.countEnabledOfMembers(tenant);
  }
}
