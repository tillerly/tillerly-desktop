import { PlanRulesUtils } from '../../src/plans/utils/plan-rules.utils';
import { PaginationUtils } from '../../src/common/utils/pagination.utils';
import { PrismaPlanDraftRepository } from '../../src/plans/drafts/prisma/prisma-plan-draft.repository';
import { PrismaPlanImplementationRepository } from '../../src/plans/implementation/prisma/prisma-plan-implementation.repository';
import { PlanMapper } from '../../src/plans/plan.mapper';
import { PrismaPlanConversationRepository } from '../../src/plans/prisma/prisma-plan-conversation.repository';
import { PrismaPlanRepository } from '../../src/plans/prisma/prisma-plan.repository';
import { HeldPlanUtils } from '../../src/plans/prisma/utils/held-plan.utils';
import { PrismaPlanPublishingRepository } from '../../src/plans/publishing/prisma/prisma-plan-publishing.repository';
import { DocumentationUtils } from '../../src/plans/publishing/utils/documentation.utils';
import { PlanQuestionsUtils } from '../../src/plans/utils/plan-questions.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import type { TestDatabase } from './database';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// Planning's repositories over a migrated PostgreSQL database, one per family, as PlansModule binds them.
export interface TestPlanning {
  mapper: PlanMapper;
  plans: PrismaPlanRepository;
  conversation: PrismaPlanConversationRepository;
  drafts: PrismaPlanDraftRepository;
  publishing: PrismaPlanPublishingRepository;
  implementation: PrismaPlanImplementationRepository;
}

export const planMapper = (): PlanMapper =>
  new PlanMapper(
    new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    new DocumentationUtils(),
    new OwnerUtils(),
    new OptionalUtils(),
    new PlanRulesUtils(),
  );

export const planningOver = (db: TestDatabase, mapper: PlanMapper = planMapper()): TestPlanning => {
  const errors = new PrismaErrorsUtils();
  const holds = new HeldPlanUtils(errors);
  return {
    mapper,
    plans: new PrismaPlanRepository(
      db.prisma,
      mapper,
      db.transactions,
      holds,
      new OptionalUtils(),
      new PaginationUtils(),
    ),
    conversation: new PrismaPlanConversationRepository(
      db.prisma,
      mapper,
      new PlanQuestionsUtils(),
      holds,
      db.transactions,
    ),
    drafts: new PrismaPlanDraftRepository(db.prisma, errors, new OptionalUtils(), db.transactions),
    publishing: new PrismaPlanPublishingRepository(db.prisma, mapper, db.writer),
    implementation: new PrismaPlanImplementationRepository(db.prisma, mapper, db.writer, holds),
  };
};
