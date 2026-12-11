import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { BuilderTicketRepository } from '../../src/builder/builder-ticket.repository';
import { PlannedTicketsService } from '../../src/builder/planned-tickets.service';
import { BuilderFlowUtils } from '../../src/builder/utils/builder-flow.utils';
import { PlannedEntryUtils } from '../../src/builder/utils/planned-entry.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import type { PlanImplementationService } from '../../src/plans/implementation/plan-implementation.service';
import type { PlanQueriesService } from '../../src/plans/plan-queries.service';
import type { TicketQueriesService } from '../../src/work/tickets/ticket-queries.service';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// The plans already implementing put their tickets in the Builder when the service starts (D80), not
// awaited: a read that fails then is logged, and never left a rejection nobody handles, which Node
// answers by stopping the process.

afterEach(() => vi.restoreAllMocks());

describe('PlannedTicketsService.onApplicationBootstrap', () => {
  test('Given the plans implementing that cannot be read, when the service starts, then the failure is logged and nothing is left unhandled', async () => {
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const service = new PlannedTicketsService(
      {} as BuilderTicketRepository,
      {} as PlanQueriesService,
      {
        implementing: () => Promise.reject(new Error('database is locked')),
      } as unknown as PlanImplementationService,
      {} as TicketQueriesService,
      new BuilderFlowUtils(new OptionalUtils()),
      new PlannedEntryUtils(),
      new ErrorUtils(),
    );

    service.onApplicationBootstrap();

    await vi.waitFor(() =>
      expect(logged).toHaveBeenCalledWith('Plans implementing not read: database is locked'),
    );
  });
});
