import { TicketTrackersService } from '../../connectors/trackers/ticket-trackers.service';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { Injectable } from '@nestjs/common';
import type { ProjectSessionKey } from '../../actors/actors.types';
import { CodeHostsService } from '../../connectors/code-hosts/code-hosts.service';
import type { PlanTicketType } from '../../plans/plans.types';
import { ProjectMapper } from '../../projects/project.mapper';
import { ProjectsService } from '../../projects/projects.service';
import { TriageScheduleQueriesService } from '../../triage-schedules/triage-schedule-queries.service';
import type { ProjectRecord } from '../../projects/projects.interface';
import type { CheckoutRequest } from '@tillerly/runner/protocol/projects/projects.types';
import type { ProjectCheckoutKind } from '../../projects/projects.types';
import { CheckoutPlaceholdersUtils } from '../../projects/utils/checkout-placeholders.utils';
import { PromptRendererUtils } from '../utils/prompt-renderer.utils';
import { TicketsService } from '../../work/tickets/tickets.service';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import { RunPlanWorkRepository } from '../run-plan-work.repository';
import type { PlannableRun } from '../runs.interface';
import { NewTicketFieldsUtils } from '../utils/new-ticket-fields.utils';
import { RunViewsRepository } from '../views/run-views.repository';
import { NO_PROJECT, PROMPT_BRANCH } from './planning.constants';
import type {
  ProjectSessionKind,
  PromptTemplate,
  SessionTarget,
  SessionWindowInput,
} from './planning.interface';
import type { TargetOrBlocked } from './planning.types';
import { SessionTargetPartsService } from './session-target-parts.service';
import { DocumentationPagesUtils } from './utils/documentation-pages.utils';
import { ProjectTargetRulesUtils } from './utils/project-target-rules.utils';
import { ResolverTicketUtils } from './utils/resolver-ticket.utils';
import { SessionTicketsUtils } from './utils/session-tickets.utils';
import { TicketSelectionUtils } from './utils/ticket-selection.utils';
import { TriageWindowUtils } from './utils/triage-window.utils';
import type { SessionWorkspaceInput } from './planning-internal.interface';

// A triage or resolver session on one project. A resolver session implements its plan ticket, or
// follows up a ticket it holds; one with neither only follows its pull requests.
@Injectable()
export class ProjectSessionTargetService {
  private readonly sessions: Record<ProjectSessionKey, ProjectSessionKind> = {
    project_errors: {
      ticket: () => Promise.resolve(null),
      window: (input) => this.triageWindow(input),
      checkout: 'repository',
    },
    project_tickets: {
      ticket: (run) =>
        this.resolverTickets.of({ run, plannedTypeOf: (key) => this.typeOfHeld(run.owner, key) }),
      window: () => Promise.resolve(''),
      checkout: 'worktrees',
    },
  };

  // What a project session works on, as its job carries it to the Runner's checkout: the repository,
  // and for a resolver the tickets whose repositories it may open and push (D86).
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
    private readonly planWork: RunPlanWorkRepository,
    private readonly views: RunViewsRepository,
    private readonly codeHosts: CodeHostsService,
    private readonly projectMapper: ProjectMapper,
    private readonly projects: ProjectsService,
    private readonly tickets: TicketsService,
    private readonly parts: SessionTargetPartsService,
    private readonly checkoutPlaceholders: CheckoutPlaceholdersUtils,
    private readonly renderer: PromptRendererUtils,
    private readonly documentationPages: DocumentationPagesUtils,
    private readonly selections: TicketSelectionUtils,
    private readonly sessionTickets: SessionTicketsUtils,
    private readonly optional: OptionalUtils,
    private readonly trackers: TicketTrackersService,
    private readonly ticketFields: NewTicketFieldsUtils,
    private readonly projectRules: ProjectTargetRulesUtils,
    private readonly resolverTickets: ResolverTicketUtils,
    private readonly windows: TriageWindowUtils,
    private readonly triageSchedules: TriageScheduleQueriesService,
  ) {}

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
    const tickets = project.connectors.tickets;
    const tracker = this.trackers.of(tickets?.tracker ?? null);
    const workspace = await this.workspaces[session.checkout]({ run, project, target, tracker });
    const triageWindow = await session.window({
      owner: run.owner,
      actorId: run.actor.id,
      projectId: project.id,
      now: new Date(),
    });
    const connections = this.projectMapper.connectionsOf(project);
    const prompt = this.renderer.render({
      template: template.text,
      variables: {
        ...this.parts.guidesOf(run.actor.type, connections),
        ticketProjectKey: tickets?.projectKey ?? '',
        ticketLabel: tickets?.label ?? '',
        baseBranch: project.baseBranch ?? '',
        newTicketFields: this.ticketFields.fieldsFor([tickets?.label ?? '']),
        ticketTitleFormat: this.ticketFields.triageTitleFormatFor(project.name),
        repoName: project.name,
        codeHostRepo: project.codeHostRepo ?? '',
        codeHostName: this.codeHosts.nameOf(project.codeHost),
        pullRequestCreateUrl: this.codeHosts.pullRequestCreateUrlOf(project, PROMPT_BRANCH) ?? '',
        resolverNumber: run.slot,
        resolverCount: run.actor.configuration.instances,
        triageWindow,
        ticketSelection: this.selections.selectionFor(target),
        ticketKeyExample: this.trackers.keyExampleOf(tracker),
        ciConfigFiles: await this.parts.ciConfigFilesOf(run.owner, project.codeHost),
        documentationPages: this.documentationPages.sentenceOf(project.connectors.documentation),
        // repoPath, and worktreesDir for a resolver: paths of the Runner's machine, left for it.
        ...this.checkoutPlaceholders.leftForTheRunner(workspace),
      },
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

  // The errors a triage reads: since its project's last successful triage started, at most as far
  // back as its member chose.
  private async triageWindow({
    owner,
    actorId,
    projectId,
    now,
  }: SessionWindowInput): Promise<string> {
    return this.windows.of({
      lastStart: await this.views.lastSucceededStart(actorId, projectId),
      maxHours: await this.triageSchedules.triageWindowOf(owner, projectId),
      now,
    });
  }

  // The kind of a ticket a resolver holds, for its branch: the one it was planned as. The others
  // (triaged bugs, tickets picked before the Builder was the only way) are bugs.
  private async typeOfHeld(tenant: OwnerRef, key: string): Promise<PlanTicketType> {
    return (await this.planWork.heldTicketKinds(tenant, key)).plannedType ?? 'bug';
  }
}
