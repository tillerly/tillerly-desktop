import { Injectable } from '@nestjs/common';
import type { Rule } from '../../../common/common.interface';
import type { DomainError } from '../../../common/domain-error';
import { PlanAlreadyPublishing } from '../../../runs/runs.errors';
import type { PlanRecord } from '../../plans.interface';
import {
  DocumentationPageNotSet,
  NothingToPublish,
  PlannerStillAnswering,
} from '../publishing.errors';
import type { PublishStartFacts } from '../publishing.interface';

// What only the documentation receives: an ADR, a domain term, not published yet.
const hasAdrToPublish = (plan: PlanRecord): boolean => plan.adrs.some((adr) => !adr.pageUrl);
const hasTermToPublish = (plan: PlanRecord): boolean =>
  plan.domainTerms.some((term) => !term.publishedAt);

// What Publish must respect, in the order it is refused: a plan is published once at a time, with
// tickets; its ADRs and domain terms need the Documentation of the repository it publishes on,
// an ADR its ADRs' index, a term its domain model page — unless the human agreed to publish without
// them (withoutDocumentation), which leaves them out; and not while the planner is answering. A plan
// of tickets only needs no documentation.
const START_RULES: readonly Rule<PublishStartFacts, DomainError>[] = [
  {
    holds: ({ plan }) => plan.status !== 'publishing',
    refusal: () => new PlanAlreadyPublishing(),
  },
  {
    holds: ({ plan }) => plan.tickets.length > 0,
    refusal: () => new NothingToPublish(),
  },
  {
    holds: ({ plan, publishesIn, withoutDocumentation }) =>
      withoutDocumentation ||
      publishesIn !== null ||
      (!hasAdrToPublish(plan) && !hasTermToPublish(plan)),
    refusal: () =>
      new DocumentationPageNotSet(
        'None of the repositories of the plan has a Documentation: choose one on Settings › Projects',
      ),
  },
  {
    holds: ({ plan, publishesIn, withoutDocumentation }) =>
      withoutDocumentation ||
      !hasAdrToPublish(plan) ||
      Boolean(publishesIn?.connectors.documentation?.adrLocation),
    refusal: ({ publishesIn }) =>
      new DocumentationPageNotSet(
        `Choose the ADRs' index of ${publishesIn?.name ?? ''} on Settings › Projects`,
      ),
  },
  {
    holds: ({ plan, publishesIn, withoutDocumentation }) =>
      withoutDocumentation ||
      !hasTermToPublish(plan) ||
      Boolean(publishesIn?.connectors.documentation?.domainLocation),
    refusal: ({ publishesIn }) =>
      new DocumentationPageNotSet(
        `Choose the domain model page of ${publishesIn?.name ?? ''} on Settings › Projects`,
      ),
  },
  {
    holds: ({ plannerAnswering }) => !plannerAnswering,
    refusal: () => new PlannerStillAnswering(),
  },
];

// The refusals of Publish (`startRefusal`): the first rule of the table that does not hold.
@Injectable()
export class PublishRulesUtils {
  startRefusal(facts: PublishStartFacts): DomainError | null {
    return START_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}
