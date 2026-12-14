import { Injectable } from '@nestjs/common';
import type { CheckoutRequest } from '@tillerly/runner/protocol/projects/projects.types';
import { ProjectsService } from '../../projects/projects.service';
import type { ProjectCheckoutKind } from '../../projects/projects.types';
import { TicketsService } from '../../work/tickets/tickets.service';
import type { SessionWorkspaceInput } from './planning-internal.interface';
import { SessionTargetPartsService } from './session-target-parts.service';
import { SessionTicketsUtils } from './utils/session-tickets.utils';

// What a project session works on, as its job carries it to the Runner's checkout (D193): the
// repository, and for a resolver the tickets of its slot whose repositories it may open and push (D86).
@Injectable()
export class ProjectWorkspaceService {
  private readonly workspaces: Record<
    ProjectCheckoutKind,
    (input: SessionWorkspaceInput) => Promise<CheckoutRequest>
  > = {
    repository: async ({ run, project }) => ({
      kind: 'repository',
      source: await this.projects.sourceOf(run.owner),
      project: this.parts.checkoutProjectOf(project),
    }),
    worktrees: async ({ run, project, target, tracker }) => ({
      kind: 'worktrees',
      source: await this.projects.sourceOf(run.owner),
      project: this.parts.checkoutProjectOf(project),
      slot: run.slot,
      tickets: this.sessionTickets.of({
        slot: run.slot,
        open: (await this.tickets.forResolver(run.owner, project.id, run.slot)).open,
        target,
        tracker,
        baseBranch: project.baseBranch,
      }),
    }),
  };

  constructor(
    private readonly projects: ProjectsService,
    private readonly tickets: TicketsService,
    private readonly parts: SessionTargetPartsService,
    private readonly sessionTickets: SessionTicketsUtils,
  ) {}

  of(kind: ProjectCheckoutKind, input: SessionWorkspaceInput): Promise<CheckoutRequest> {
    return this.workspaces[kind](input);
  }
}
