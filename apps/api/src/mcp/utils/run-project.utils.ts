import { Injectable } from '@nestjs/common';
import { assertFound } from '../../common/assert';
import type { RepositoryOnHost } from '../../connectors/code-hosts/code-hosts.interface';
import type { TicketTracker } from '../../connectors/trackers/ticket-tracker.port';
import { TicketTrackersService } from '../../connectors/trackers/ticket-trackers.service';
import type { ProjectRecord } from '../../projects/projects.interface';
import { ProjectsService } from '../../projects/projects.service';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import { NoCodeHostRemote, ProjectOfRunGone } from '../mcp.errors';

// The project a triage's or a resolver's run works on, its owner's (D48), and its repository on the
// code host: what the tools of both read it by.
@Injectable()
export class RunProjectUtils {
  constructor(
    private readonly projects: ProjectsService,
    private readonly trackers: TicketTrackersService,
  ) {}

  async projectOf(owner: OwnerRef, projectId: string): Promise<ProjectRecord> {
    return assertFound(
      await this.projects.findRecord(owner, projectId),
      () => new ProjectOfRunGone(),
    );
  }

  // The tracker of the run's project's Tickets, which makes a key a new branch's segment (D136);
  // null for none.
  async trackerOf(owner: OwnerRef, projectId: string): Promise<TicketTracker | null> {
    const project = await this.projectOf(owner, projectId);
    return this.trackers.of(project.connectors.tickets?.tracker ?? null);
  }

  // The repository of the run's project and its code host: both set, or neither (a CHECK of
  // projects).
  async repositoryOf(owner: OwnerRef, projectId: string): Promise<RepositoryOnHost> {
    const project = await this.projectOf(owner, projectId);
    return {
      codeHost: assertFound(project.codeHost, () => new NoCodeHostRemote(project.name)),
      repo: assertFound(project.codeHostRepo, () => new NoCodeHostRemote(project.name)),
    };
  }
}
