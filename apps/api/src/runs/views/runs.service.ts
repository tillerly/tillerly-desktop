import { Injectable } from '@nestjs/common';
import { assertAffectedOr, assertFound } from '../../common/assert';
import type { PageQuery, Page } from '../../common/common.types';
import { OwnershipUtils } from '../../tenancy/utils/ownership.utils';
import { MembersService } from '../../members/members.service';
import { HumanActionsService } from '../../work/human-actions/human-actions.service';
import { RunNotFound, RunNotYours, TriageNotFound, TriageStillActive } from '../runs.errors';
import type { RunFilter } from './views.interface';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import { COST_MONTH_MS, COST_WEEK_MS } from './views.constants';
import { RunViewMapper } from './run-view.mapper';
import { RunViewsRepository } from './run-views.repository';
import type { CostTotals, RunDetailView, RunView, TriageRunView } from './views.types';

// What the dashboard reads of the runs, each with its owner, and the removal of a triage. What other
// modules read of the runs is RunQueriesService's.
@Injectable()
export class RunsService {
  constructor(
    private readonly runs: RunViewsRepository,
    private readonly mapper: RunViewMapper,
    private readonly members: MembersService,
    private readonly ownership: OwnershipUtils,
    private readonly humanActions: HumanActionsService,
  ) {}

  // Newest first, by pages, each with its owner.
  async list(viewer: OwnerRef, filter: RunFilter): Promise<Page<RunView>> {
    const { rows, next } = await this.runs.page(viewer, filter);
    const owners = await this.members.ownersOf(
      viewer,
      rows.map((run) => run.ownerId),
    );
    return { items: rows.map((run, index) => this.mapper.toNamedView(run, owners[index])), next };
  }

  // The triages of the Triage page, newest first, by pages, each with its owner.
  async triages(tenant: TenantRef, query: PageQuery): Promise<Page<TriageRunView>> {
    const { rows, next } = await this.runs.pageTriages(tenant, query);
    const owners = await this.members.ownersOf(
      tenant,
      rows.map((triage) => triage.ownerId),
    );
    return {
      items: rows.map((triage, index) => this.mapper.toNamedTriage(triage, owners[index])),
      next,
    };
  }

  // Delete on the Triage page, by its owner only: a triage that ended leaves the list and loses
  // its log; its cost stays in the totals. The owner is in the write's where; when it matched
  // nothing, the triage is gone, another member's, or still queued or running.
  async removeTriage(viewer: OwnerRef, id: string): Promise<void> {
    await assertAffectedOr(await this.runs.removeTriage(viewer, id, new Date()), async () => {
      const triage = await this.runs.findTriageStatus(viewer, id);
      return (
        this.ownership.refusalOf(
          { ownerId: triage?.ownerId ?? null, viewer },
          { missing: () => new TriageNotFound(id), another: () => new RunNotYours(id) },
        ) ?? new TriageStillActive()
      );
    });
  }

  async get(tenant: TenantRef, id: string): Promise<RunDetailView> {
    const run = assertFound(
      await this.runs.findDetail(tenant, id, await this.humanActions.stopOfRun(tenant, id)),
      () => new RunNotFound(id),
    );
    const [owner] = await this.members.ownersOf(tenant, [run.ownerId]);
    return this.mapper.toNamedDetail(run, owner);
  }

  // The cost of the runs that finished today (local time), in the last 7 and 30 days, and ever.
  async costTotals(tenant: TenantRef, now = new Date()): Promise<CostTotals> {
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    return this.runs.costTotals(tenant, {
      startOfToday,
      weekAgo: new Date(now.getTime() - COST_WEEK_MS),
      monthAgo: new Date(now.getTime() - COST_MONTH_MS),
    });
  }
}
