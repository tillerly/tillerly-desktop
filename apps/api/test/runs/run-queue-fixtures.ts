import { ErrorUtils } from '../../src/common/utils/error.utils';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import type { ProjectsService } from '../../src/projects/projects.service';
import type { RunDispatchService } from '../../src/runs/dispatch/run-dispatch.service';
import type { RunPlannerService } from '../../src/runs/planning/run-planner.service';
import { RunDispatchLoopService } from '../../src/runs/queue/run-dispatch-loop.service';
import type { RunQueueRepository } from '../../src/runs/queue/run-queue.repository';
import { RunQueueService } from '../../src/runs/queue/run-queue.service';
import { RunReconciliationService } from '../../src/runs/queue/run-reconciliation.service';
import { LeastBusySlotsUtils } from '../../src/runs/queue/utils/least-busy-slots.utils';
import { TriageRequestRulesUtils } from '../../src/runs/queue/utils/triage-request-rules.utils';
import type { RunLifecycleRepository } from '../../src/runs/run-lifecycle.repository';
import type { Runner } from '../../src/runs/runner.port';
import { OwnershipUtils } from '../../src/tenancy/utils/ownership.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { RunTokensService } from '../../src/runs/dispatch/run-tokens.service';
import { testRunTokens } from '../common/test-config';
import { BlockedUtils } from '../../src/runs/planning/utils/blocked.utils';

// What the queue family is built over: its repositories, and the collaborators a test gives it (an
// empty stand-in for the ones it does not reach, a dispatch that holds no run).
export interface RunQueueParts {
  queue: RunQueueRepository;
  lifecycle: RunLifecycleRepository;
  planner?: RunPlannerService;
  dispatcher?: RunDispatchService;
  runner?: Runner;
  projects?: ProjectsService;
  tokens?: RunTokensService;
  errors?: ErrorUtils;
}

// The queue family as RunsModule wires it: the use cases, the dispatcher they kick, and the start
// reconciliation that opens it (onApplicationBootstrap).
export const runQueueOver = ({
  queue,
  lifecycle,
  planner = {} as RunPlannerService,
  dispatcher = { stop: () => false } as unknown as RunDispatchService,
  runner = { onConnect: () => undefined } as unknown as Runner,
  projects = {} as ProjectsService,
  tokens = testRunTokens(),
  errors = new ErrorUtils(),
}: RunQueueParts) => {
  const loop = new RunDispatchLoopService(
    queue,
    lifecycle,
    planner,
    dispatcher,
    errors,
    new BlockedUtils(),
  );
  return {
    queue: new RunQueueService(
      queue,
      lifecycle,
      loop,
      dispatcher,
      projects,
      new TriageRequestRulesUtils(),
      new OwnershipUtils(),
      new LeastBusySlotsUtils(),
      new DateFormatUtils(),
      new OptionalUtils(),
    ),
    loop,
    reconciliation: new RunReconciliationService(
      queue,
      lifecycle,
      loop,
      dispatcher,
      runner,
      tokens,
      errors,
    ),
  };
};
