import { Injectable } from '@nestjs/common';
import { ProjectsService } from '../../projects/projects.service';
import { PromptRendererUtils } from '../utils/prompt-renderer.utils';
import type { PlannablePlan, PlannableRun } from '../runs.interface';
import type { PromptTemplate, SessionTarget } from './planning.interface';
import type { TargetOrBlocked } from './planning.types';
import { SessionTargetPartsService } from './session-target-parts.service';
import { BlockedUtils } from './utils/blocked.utils';

// The publisher of a plan: it writes the tickets on the trackers of the plan's repositories, and the
// documentation of one of them only.
@Injectable()
export class PublisherSessionTargetService implements SessionTarget {
  constructor(
    private readonly projects: ProjectsService,
    private readonly parts: SessionTargetPartsService,
    private readonly renderer: PromptRendererUtils,
    private readonly blocked: BlockedUtils,
  ) {}

  async of(run: PlannableRun, template: PromptTemplate): Promise<TargetOrBlocked> {
    return run.plan
      ? this.targetOf(run, run.plan, template)
      : this.blocked.of('The plan no longer exists', true);
  }

  // The documentation it writes is the one of the repository Publish stored on the plan
  // (Planning's rule).
  private async targetOf(
    run: PlannableRun,
    plan: PlannablePlan,
    template: PromptTemplate,
  ): Promise<TargetOrBlocked> {
    const publishesIn = plan.repositories.find(
      (repository) => repository.id === plan.documentationProjectId,
    );
    const connections = [
      ...this.parts
        .connectionsOf(plan.repositories)
        .filter((connection) => connection.role !== 'documentation'),
      ...[publishesIn?.connectors.documentation].filter((connection) => connection != null),
    ];
    return {
      workspace: {
        kind: 'plan',
        source: await this.projects.sourceOf(run.owner),
        planId: plan.id,
        repositories: [],
      },
      connections,
      // The publisher reads no code host: it writes the plan's tickets and documents.
      codeHosts: [],
      extraConnectorKeys: [],
      extraGrants: [],
      // Its owner's active version of the Publisher, or its Default instructions.
      promptRecord: template.prompt,
      prompt: this.renderer.render({
        template: template.text,
        variables: { planTitle: plan.title, ...this.parts.guidesOf('publisher', connections) },
      }),
    };
  }
}
