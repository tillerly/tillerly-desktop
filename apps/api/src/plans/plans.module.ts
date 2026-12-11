import { Module } from '@nestjs/common';
import { MembersModule } from '../members/members.module';
import { ProjectsModule } from '../projects/projects.module';
import { RunsModule } from '../runs/runs.module';
import { WorkModule } from '../work/work.module';
import { PlanDraftRepository } from './drafts/plan-draft.repository';
import { PlanDraftsService } from './drafts/plan-drafts.service';
import { PrismaPlanDraftRepository } from './drafts/prisma/prisma-plan-draft.repository';
import { PlanDraftsUtils } from './drafts/utils/plan-drafts.utils';
import { PlanTicketRulesUtils } from './drafts/utils/plan-ticket-rules.utils';
import { TicketOrderUtils } from './drafts/utils/ticket-order.utils';
import { PlanImplementationRepository } from './implementation/plan-implementation.repository';
import { PlanImplementationService } from './implementation/plan-implementation.service';
import { PlanTicketViewsService } from './implementation/plan-ticket-views.service';
import { PrismaPlanImplementationRepository } from './implementation/prisma/prisma-plan-implementation.repository';
import { ImplementationStateUtils } from './implementation/utils/implementation-state.utils';
import { PlanConversationRepository } from './plan-conversation.repository';
import { PlanConversationService } from './plan-conversation.service';
import { PlanEpicsService } from './plan-epics.service';
import { PlanMapper } from './plan.mapper';
import { PlanQueriesService } from './plan-queries.service';
import { PlanRepository } from './plan.repository';
import { PlanRunListener } from './plan-run-listener.service';
import { PlansController } from './plans.controller';
import { PlansService } from './plans.service';
import { PrismaPlanConversationRepository } from './prisma/prisma-plan-conversation.repository';
import { PrismaPlanRepository } from './prisma/prisma-plan.repository';
import { HeldPlanUtils } from './prisma/utils/held-plan.utils';
import { PlanPublishingRepository } from './publishing/plan-publishing.repository';
import { PlanPublishingService } from './publishing/plan-publishing.service';
import { PrismaPlanPublishingRepository } from './publishing/prisma/prisma-plan-publishing.repository';
import { DocumentationUtils } from './publishing/utils/documentation.utils';
import { PublishRulesUtils } from './publishing/utils/publish-rules.utils';
import { TicketSummaryUtils } from './publishing/utils/ticket-summary.utils';
import { ImportedTicketUtils } from './utils/imported-ticket.utils';
import { PlanEpicsUtils } from './utils/plan-epics.utils';
import { PlanQuestionsUtils } from './utils/plan-questions.utils';
import { PlanRepositoriesUtils } from './utils/plan-repositories.utils';
import { PlanRulesUtils } from './utils/plan-rules.utils';

// Planning: the plan and its conversation at the root, and its three families, each with its own
// repository and contract — the drafts (drafts/), their publishing (publishing/) and the
// implementation of the published tickets (implementation/).
@Module({
  imports: [RunsModule, ProjectsModule, WorkModule, MembersModule],
  controllers: [PlansController],
  providers: [
    PlansService,
    PlanConversationService,
    PlanQueriesService,
    PlanDraftsService,
    PlanEpicsService,
    PlanPublishingService,
    PlanImplementationService,
    PlanTicketViewsService,
    PlanRunListener,
    PlanRulesUtils,
    PlanRepositoriesUtils,
    PlanQuestionsUtils,
    PlanEpicsUtils,
    PublishRulesUtils,
    PlanMapper,
    HeldPlanUtils,
    DocumentationUtils,
    ImplementationStateUtils,
    ImportedTicketUtils,
    TicketSummaryUtils,
    PlanDraftsUtils,
    PlanTicketRulesUtils,
    TicketOrderUtils,
    { provide: PlanRepository, useClass: PrismaPlanRepository },
    { provide: PlanConversationRepository, useClass: PrismaPlanConversationRepository },
    { provide: PlanDraftRepository, useClass: PrismaPlanDraftRepository },
    { provide: PlanPublishingRepository, useClass: PrismaPlanPublishingRepository },
    { provide: PlanImplementationRepository, useClass: PrismaPlanImplementationRepository },
  ],
  // The MCP tools (the planner's, the publisher's), the Builder and a Reassign.
  exports: [
    PlansService,
    PlanConversationService,
    PlanQueriesService,
    PlanDraftsService,
    PlanPublishingService,
    PlanImplementationService,
    ImportedTicketUtils,
  ],
})
export class PlansModule {}
