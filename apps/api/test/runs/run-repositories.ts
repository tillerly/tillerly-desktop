import { PeriodSqlUtils } from '../../src/prisma/utils/period-sql.utils';
import { ResolverSlotsUtils } from '../../src/actors/utils/resolver-slots.utils';
import { PaginationUtils } from '../../src/common/utils/pagination.utils';
import type { PrismaDomainEventWriter } from '../../src/domain-events/prisma/prisma-domain-event.writer';
import type { PrismaService } from '../../src/prisma/prisma.service';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import type { ProjectMapper } from '../../src/projects/project.mapper';
import { PlannableRunMapper } from '../../src/runs/plannable-run.mapper';
import { PrismaRunLifecycleRepository } from '../../src/runs/prisma/prisma-run-lifecycle.repository';
import { PrismaRunLogRepository } from '../../src/runs/prisma/prisma-run-log.repository';
import { RunLogMapper } from '../../src/runs/run-log.mapper';
import { PrismaRunPlanWorkRepository } from '../../src/runs/prisma/prisma-run-plan-work.repository';
import { PrismaRunQueueRepository } from '../../src/runs/prisma/prisma-run-queue.repository';
import { PrismaRunViewsRepository } from '../../src/runs/prisma/prisma-run-views.repository';
import { RunLifecycleMapper } from '../../src/runs/run-lifecycle.mapper';
import { RunPlanWorkMapper } from '../../src/runs/run-plan-work.mapper';
import { SlotNameUtils } from '../../src/runs/utils/slot-name.utils';
import { RunViewMapper } from '../../src/runs/views/run-view.mapper';
import { RunPromptUtils } from '../../src/runs/views/utils/run-prompt.utils';
import { BuildStateUtils } from '../../src/work/builds/utils/build-state.utils';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// What the run repositories are built over: a migrated PostgreSQL database, its outbox, the transactions of
// the calls, and the projects' mapper (the runs read their projects through it).
export interface RunRepositoriesInput {
  prisma: PrismaService;
  writer: PrismaDomainEventWriter;
  projects: ProjectMapper;
  transactions?: PrismaTransactions;
}

// The run repositories as RunsModule binds them, each over its Prisma implementation and its mapper.
export const runRepositoriesOver = ({
  prisma,
  writer,
  projects,
  transactions = new PrismaTransactions(
    prisma,
    new PrismaErrorsUtils(),
    new TransactionPauseUtils(),
  ),
}: RunRepositoriesInput) => {
  const lifecycleMapper = new RunLifecycleMapper();
  const logs = new PrismaRunLogRepository(prisma, transactions, new RunLogMapper());
  const viewMapper = new RunViewMapper(new SlotNameUtils(), new RunPromptUtils());
  return {
    lifecycle: new PrismaRunLifecycleRepository(
      prisma,
      lifecycleMapper,
      writer,
      new PrismaErrorsUtils(),
      new OptionalUtils(),
    ),
    queue: new PrismaRunQueueRepository(
      prisma,
      new PlannableRunMapper(
        projects,
        new BuildStateUtils(),
        new ResolverSlotsUtils(),
        new TicketSessionsUtils(),
      ),
      lifecycleMapper,
      transactions,
    ),
    planWork: new PrismaRunPlanWorkRepository(
      prisma,
      new RunPlanWorkMapper(projects),
      transactions,
    ),
    views: new PrismaRunViewsRepository(
      prisma,
      viewMapper,
      lifecycleMapper,
      new PaginationUtils(),
      transactions,
      logs,
      new OptionalUtils(),
      new PeriodSqlUtils(),
    ),
    viewMapper,
    logs,
  };
};

export type RunRepositories = ReturnType<typeof runRepositoriesOver>;
