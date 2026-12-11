import { Injectable } from '@nestjs/common';
import type { ProjectRecord } from '../../projects/projects.interface';
import type { ProjectMoves, ReferencedProjects } from '../reassign.interface';

// Where a plan's work goes on the new owner's machine (D48): each project of the old owner it is
// on, to the new owner's project of the same repository on the code host.
@Injectable()
export class ProjectMovesUtils {
  // The old owner's projects the plan's open work is on: its repositories, its tickets', the one it
  // publishes on, and the ones of the Builder tickets, resolvers' tickets, human actions and sessions
  // that move with it.
  referencedOf({ work, projects }: ReferencedProjects): ProjectRecord[] {
    const ids = new Set([
      ...work.plan.projects.map((project) => project.id),
      ...work.plan.tickets.map((ticket) => ticket.projectId),
      ...[work.plan.documentationProjectId].flatMap((id) => (id ? [id] : [])),
      ...work.builderTickets.map((ticket) => ticket.projectId),
      ...work.deliveryTickets.map((ticket) => ticket.projectId),
      ...work.humanActions.map((action) => action.projectId),
      ...work.runs.flatMap((run) => (run.projectId ? [run.projectId] : [])),
    ]);
    return projects.filter((project) => ids.has(project.id));
  }

  // A repository the new owner has no project of is missing, by its code host and its slug
  // (owner/repo on two code hosts is two repositories); a project on no code host, which no other
  // member can have, by its name.
  movesOf(referenced: readonly ProjectRecord[], targets: readonly ProjectRecord[]): ProjectMoves {
    const byRepository = new Map(
      targets.flatMap((project) =>
        project.codeHostRepo ? [[this.repositoryOf(project), project.id]] : [],
      ),
    );
    const moves = referenced.map((project) => ({
      project,
      movedTo: project.codeHostRepo ? byRepository.get(this.repositoryOf(project)) : undefined,
    }));
    return {
      projectIds: new Map(
        moves.flatMap(({ project, movedTo }) => (movedTo ? [[project.id, movedTo]] : [])),
      ),
      missing: moves
        .filter(({ movedTo }) => movedTo === undefined)
        .map(({ project }) => project.codeHostRepo ?? project.name),
    };
  }

  private repositoryOf({ codeHost, codeHostRepo }: ProjectRecord): string {
    return JSON.stringify([codeHost, codeHostRepo]);
  }
}
