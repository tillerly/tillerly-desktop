import { Injectable } from '@nestjs/common';
import { TURN_INPUT_ROLES } from '../../plans/plans.constants';
import { ProjectsService } from '../../projects/projects.service';
import { CheckoutPlaceholdersUtils } from '../../projects/utils/checkout-placeholders.utils';
import { RunPlanWorkRepository } from '../run-plan-work.repository';
import type { PlannableRun, PlannerTurn, PlannerTurnMessage } from '../runs.interface';
import { NewTicketFieldsUtils } from '../utils/new-ticket-fields.utils';
import type { PromptTemplate, SessionTarget } from './planning.interface';
import type { TargetOrBlocked } from './planning.types';
import { SessionTargetPartsService } from './session-target-parts.service';
import { BlockedUtils } from './utils/blocked.utils';
import { PlannerPromptUtils } from './utils/planner-prompt.utils';

// A turn of the planning conversation: the human's messages not answered yet, in the conversation the
// harness resumes. The planner can read every repository of the plan.
@Injectable()
export class PlannerSessionTargetService implements SessionTarget {
  constructor(
    private readonly planWork: RunPlanWorkRepository,
    private readonly projects: ProjectsService,
    private readonly parts: SessionTargetPartsService,
    private readonly checkoutPlaceholders: CheckoutPlaceholdersUtils,
    private readonly plannerPrompts: PlannerPromptUtils,
    private readonly ticketFields: NewTicketFieldsUtils,
    private readonly blocked: BlockedUtils,
  ) {}

  async of(run: PlannableRun, template: PromptTemplate): Promise<TargetOrBlocked> {
    const plan = await this.planWork.plannerTurn(run.planId ?? '');
    return plan
      ? this.turnOf(run, plan, template)
      : this.blocked.of('The plan no longer exists', true);
  }

  // A turn with nothing new to answer has nothing left to do.
  private async turnOf(
    run: PlannableRun,
    plan: PlannerTurn,
    template: PromptTemplate,
  ): Promise<TargetOrBlocked> {
    const pending = plan.messages.filter(
      (message) => TURN_INPUT_ROLES.includes(message.role) && message.runId === null,
    );
    return pending.length > 0
      ? this.targetOf(run, plan, pending, template)
      : this.blocked.of('No new message to answer', true);
  }

  private async targetOf(
    run: PlannableRun,
    plan: PlannerTurn,
    pending: readonly PlannerTurnMessage[],
    template: PromptTemplate,
  ): Promise<TargetOrBlocked> {
    const repositories = plan.repositories.filter((project) => project.present);
    const connections = this.parts.connectionsOf(repositories);
    const withKeys = repositories.map((project, index) => ({
      name: project.name,
      path: this.checkoutPlaceholders.placeholderOf(
        this.checkoutPlaceholders.repositoryPathName(index),
      ),
      codeHostRepo: project.codeHostRepo,
      ticketProjectKey: project.connectors.tickets?.projectKey ?? null,
      adrLocation: project.connectors.documentation?.adrLocation ?? null,
      domainLocation: project.connectors.documentation?.domainLocation ?? null,
    }));
    const turn = this.plannerPrompts.turnPromptOf(plan, template);
    const prompt = this.plannerPrompts.build({
      template: template.text,
      resuming: Boolean(plan.harnessSessionId),
      pending: pending.map((message) => ({ role: message.role, content: message.content })),
      transcript: plan.messages
        .filter((message) => message.runId !== null)
        .map((message) => ({ role: message.role, content: message.content })),
      variables: {
        planTitle: plan.title,
        repositories: this.plannerPrompts.repositoriesBlock(withKeys),
        ...this.parts.guidesOf('planner', connections),
        ticketSummaryFormat: this.ticketFields.plannedSummaryFormat(),
        epic: this.plannerPrompts.epicSentenceOf(plan),
      },
    });
    return {
      workspace: {
        kind: 'plan',
        source: await this.projects.sourceOf(run.owner),
        planId: plan.id,
        repositories: repositories.map((project) => this.parts.checkoutProjectOf(project)),
      },
      prompt,
      connections,
      // The planner reads its repositories' clones, never their code host.
      codeHosts: [],
      extraConnectorKeys: [],
      extraGrants: [],
      planMessageIds: pending.map((message) => message.id),
      resumeSessionId: plan.harnessSessionId ?? undefined,
      promptRecord: turn.prompt,
      planConversation: turn.planConversation,
    };
  }
}
