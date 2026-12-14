import { Injectable } from '@nestjs/common';
import type { RenderedPrompt, RenderInput } from '@tillerly/runner/protocol/runs/runs.interface';
import type { ProjectRecord } from '../../projects/projects.interface';
import { CodeHostsService } from '../../connectors/code-hosts/code-hosts.service';
import { TicketTrackersService } from '../../connectors/trackers/ticket-trackers.service';
import { CheckoutPlaceholdersUtils } from '../../projects/utils/checkout-placeholders.utils';
import { NewTicketFieldsUtils } from '../utils/new-ticket-fields.utils';
import { PromptRendererUtils } from '../utils/prompt-renderer.utils';
import { PROMPT_BRANCH } from './planning.constants';
import type { ProjectPromptInput } from './planning-internal.interface';
import { SessionTargetPartsService } from './session-target-parts.service';
import { DocumentationPagesUtils } from './utils/documentation-pages.utils';
import { TicketSelectionUtils } from './utils/ticket-selection.utils';

// A triage's or a resolver's prompt on its project (D193): its template filled with the guides of the
// connectors it reaches, its project's variables, each written by name, then the paths of the
// Runner's machine its job leaves for it ({{repoPath}}, and {{worktreesDir}} for a resolver).
@Injectable()
export class ProjectPromptService {
  constructor(
    private readonly renderer: PromptRendererUtils,
    private readonly parts: SessionTargetPartsService,
    private readonly codeHosts: CodeHostsService,
    private readonly trackers: TicketTrackersService,
    private readonly ticketFields: NewTicketFieldsUtils,
    private readonly selections: TicketSelectionUtils,
    private readonly documentationPages: DocumentationPagesUtils,
    private readonly checkoutPlaceholders: CheckoutPlaceholdersUtils,
  ) {}

  async of({
    run,
    project,
    template,
    target,
    tracker,
    workspace,
    triageWindow,
    connections,
  }: ProjectPromptInput): Promise<RenderedPrompt> {
    return this.renderer.render({
      template: template.text,
      variables: this.renderer.variablesOf([
        this.parts.guidesOf(run.actor.type, connections),
        this.ticketsVariablesOf(project),
        {
          baseBranch: project.baseBranch ?? '',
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
        },
        this.checkoutPlaceholders.leftForTheRunner(workspace),
      ]),
    });
  }

  // What its prompt says of its project's Tickets: the tracker's project, its label and the fields
  // of a new ticket — empty for a project with none.
  private ticketsVariablesOf(project: ProjectRecord): RenderInput['variables'] {
    const tickets = project.connectors.tickets;
    return {
      ticketProjectKey: tickets?.projectKey ?? '',
      ticketLabel: tickets?.label ?? '',
      newTicketFields: this.ticketFields.fieldsFor([tickets?.label ?? '']),
    };
  }
}
