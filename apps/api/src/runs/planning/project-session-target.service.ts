import { Injectable } from '@nestjs/common';
import type { ProjectSessionKey } from '../../actors/actors.types';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { TicketTrackersService } from '../../connectors/trackers/ticket-trackers.service';
import { ProjectMapper } from '../../projects/project.mapper';
import type { ProjectRecord } from '../../projects/projects.interface';
import type { PlannableRun } from '../runs.interface';
import { NO_PROJECT } from './planning.constants';
import type { ProjectSessionKind, PromptTemplate, SessionTarget } from './planning.interface';
import type { TargetOrBlocked } from './planning.types';
import { ProjectPromptService } from './project-prompt.service';
import { ProjectWorkspaceService } from './project-workspace.service';
import { ResolverTargetStrategy } from './strategies/resolver-target.strategy';
import { TriageTargetStrategy } from './strategies/triage-target.strategy';
import { ProjectTargetRulesUtils } from './utils/project-target-rules.utils';
import { TicketSelectionUtils } from './utils/ticket-selection.utils';

// A triage or resolver session on one project (D193): the project's rules first, then what its kind
// works on (a strategy by its actor's session key: its ticket, the errors it reads, its checkout),
// then its workspace (ProjectWorkspaceService), then its prompt (ProjectPromptService).
@Injectable()
export class ProjectSessionTargetService {
  private readonly sessions: Record<ProjectSessionKey, ProjectSessionKind>;

  constructor(
    private readonly projectRules: ProjectTargetRulesUtils,
    private readonly trackers: TicketTrackersService,
    private readonly projectMapper: ProjectMapper,
    private readonly workspaces: ProjectWorkspaceService,
    private readonly prompts: ProjectPromptService,
    private readonly selections: TicketSelectionUtils,
    private readonly optional: OptionalUtils,
    triage: TriageTargetStrategy,
    resolver: ResolverTargetStrategy,
  ) {
    this.sessions = { project_errors: triage, project_tickets: resolver };
  }

  // The target of a session of this kind on a project: on its errors (the triage's), on its tickets
  // (a resolver's), as its actor's definition names it (SESSION_TARGET_OF).
  forSession(key: ProjectSessionKey): SessionTarget {
    return { of: (run, template) => this.of(run, template, key) };
  }

  private async of(
    run: PlannableRun,
    template: PromptTemplate,
    key: ProjectSessionKey,
  ): Promise<TargetOrBlocked> {
    return run.project ? this.onProject(run, run.project, template, key) : NO_PROJECT;
  }

  // The project's rules first (ProjectTargetRulesUtils), then its ticket's and its resolver's: the
  // first that does not hold blocks the session, or drops it.
  private async onProject(
    run: PlannableRun,
    project: ProjectRecord,
    template: PromptTemplate,
    key: ProjectSessionKey,
  ): Promise<TargetOrBlocked> {
    const facts = { run, project, instances: run.actor.configuration.instances };
    return (
      this.projectRules.blockerOf(facts) ??
      this.projectRules.ticketBlockerOf(facts) ??
      (await this.targetOn(run, project, template, key))
    );
  }

  private async targetOn(
    run: PlannableRun,
    project: ProjectRecord,
    template: PromptTemplate,
    key: ProjectSessionKey,
  ): Promise<TargetOrBlocked> {
    const session = this.sessions[key];
    const target = await session.ticket(run);
    const tracker = this.trackers.of(project.connectors.tickets?.tracker ?? null);
    const workspace = await this.workspaces.of(session.checkout, { run, project, target, tracker });
    const connections = this.projectMapper.connectionsOf(project);
    const prompt = await this.prompts.of({
      run,
      project,
      template,
      target,
      tracker,
      workspace,
      triageWindow: await session.window({
        owner: run.owner,
        actorId: run.actor.id,
        projectId: project.id,
        now: new Date(),
      }),
      connections,
    });
    return {
      workspace,
      prompt,
      connections,
      codeHosts: this.optional.listOf(project.codeHost),
      targetNote: this.selections.noteOf(target) ?? undefined,
      extraConnectorKeys: this.selections.extrasFor(target).connectorKeys,
      extraGrants: this.selections.extrasFor(target).grants,
      promptRecord: template.prompt,
    };
  }
}
