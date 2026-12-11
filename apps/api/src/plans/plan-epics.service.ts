import { Injectable } from '@nestjs/common';
import type { TicketTrackerShape } from '../connectors/trackers/trackers.interface';
import type { TrackerKind } from '../connectors/trackers/trackers.types';
import { TicketTrackersService } from '../connectors/trackers/ticket-trackers.service';
import { ProjectsService } from '../projects/projects.service';
import type { PlanEpicsQuery, PlanEpicsView } from './plans.types';
import { PlanEpicsUtils } from './utils/plan-epics.utils';
import type { OwnerRef } from '../tenancy/tenancy.interface';

// The open epics a plan's epic is chosen from (CONTEXT.md, Epic), read through the ticket tracker
// port: nothing here names a tracker. A site that cannot be read is named, and the others listed.
@Injectable()
export class PlanEpicsService {
  constructor(
    private readonly projects: ProjectsService,
    private readonly trackers: TicketTrackersService,
    private readonly rules: PlanEpicsUtils,
  ) {}

  // Read with the credential of who is looking (D31).
  async epics({ projectIds, search }: PlanEpicsQuery, viewer: OwnerRef): Promise<PlanEpicsView> {
    await this.projects.assertExist(viewer, projectIds);
    const repositories = await Promise.all(
      projectIds.map((id) => this.projects.getRecord(viewer, id)),
    );
    const searches = this.rules.searchesOf(
      repositories.map(({ connectors }) => ({
        tickets: connectors.tickets,
        siteUrl: this.trackers.siteUrlOf(connectors.tickets),
      })),
    );
    const settled = await Promise.allSettled(
      searches.map(({ tracker, siteUrl, projectKeys }) =>
        this.readerOf(tracker).epicsOf(viewer, { siteUrl, projectKeys, text: search }),
      ),
    );
    return this.rules.outcomesOf(searches, settled);
  }

  // The adapter of a tracker; one the service has no adapter for fails its site, not the list.
  private readerOf(tracker: TrackerKind): Pick<TicketTrackerShape, 'epicsOf'> {
    return (
      this.trackers.of(tracker) ?? {
        epicsOf: () => Promise.reject(new Error(`No adapter reads ${tracker}`)),
      }
    );
  }
}
