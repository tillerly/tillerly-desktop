import { Inject, Injectable } from '@nestjs/common';
import { raise } from '../../common/assert';
import { TRAILING_SLASHES } from '../../common/common.constants';
import { Registry } from '../../common/registry';
import { NO_TICKET_KEY_EXAMPLE, TICKET_TRACKERS } from './trackers.constants';
import { TrackerAdapterMissing, TrackerProjectKeyRefused, TrackerUnknown } from './trackers.errors';
import type {
  TrackerAt,
  TrackerConnection,
  TrackerOfProject,
  TrackerProjectKeyInput,
  TrackerProjectKeyRef,
  TrackerSite,
} from './trackers.interface';
import type { TrackerKind, TicketUrlTemplate } from './trackers.types';
import { TicketTracker } from './ticket-tracker.port';
import { TrackerSitesUtils } from './utils/tracker-sites.utils';

// The ticket trackers the service reads, each a TicketTracker adapter: the one of a project's
// Tickets connector, with the site its tickets are read on.
@Injectable()
export class TicketTrackersService {
  // The trackers of the plug-ins, by kind.
  private readonly trackers: Registry<TicketTracker>;

  constructor(
    @Inject(TICKET_TRACKERS) trackers: readonly TicketTracker[],
    private readonly sites: TrackerSitesUtils,
  ) {
    this.trackers = new Registry(
      trackers,
      (tracker) => tracker.kind,
      (kind) => new TrackerAdapterMissing(kind),
    );
  }

  of(kind: TrackerKind | null): TicketTracker | null {
    return this.trackers.find(kind ?? '');
  }

  // A key of a tracker's tickets, as a prompt's examples show one ({{ticketKeyExample}}); a
  // neutral one for no tracker: none, or one no plug-in brings (of).
  keyExampleOf(tracker: TicketTracker | null): string {
    return tracker?.keyExample ?? NO_TICKET_KEY_EXAMPLE;
  }

  // What a site of a tracker is refused for: a kind no plug-in brings; null for one it does, or
  // for no tracker.
  kindRefusalOf(kind: TrackerKind | undefined): TrackerUnknown | null {
    return kind === undefined || this.trackers.has(kind) ? null : new TrackerUnknown(kind);
  }

  // The tracker's project a project's tickets are read in: the one its Tickets name, else the one its
  // tracker reads for its repository (defaultProjectKeyOf); null for none, or no tracker.
  projectKeyOf({ tracker, projectKey, repository }: TrackerProjectKeyInput): string | null {
    return projectKey ?? this.of(tracker)?.defaultProjectKeyOf(repository) ?? null;
  }

  // Whether a project's tickets can be read in the project it names: one of its tracker's shape. No
  // project, or no tracker, is nothing to refuse.
  acceptsProjectKey({ tracker, projectKey }: TrackerProjectKeyRef): boolean {
    const found = this.of(tracker);
    return projectKey === null || found === null || found.projectKeyPattern.test(projectKey);
  }

  // What the project a project's Tickets name is refused for: a shape its tracker does not read.
  projectKeyRefusalOf(ref: TrackerProjectKeyRef): TrackerProjectKeyRefused | null {
    return this.acceptsProjectKey(ref)
      ? null
      : new TrackerProjectKeyRefused(
          ref.projectKey ?? '',
          this.of(ref.tracker)?.projectKeyExample ?? '',
        );
  }

  // The adapter and the site of a tracker; null when it names no tracker, no site,
  // or a tracker the service has no adapter for.
  at({ tracker, siteUrl }: TrackerAt): TrackerOfProject | null {
    const found = (tracker && siteUrl.trim() && this.of(tracker)) || null;
    return found && { tracker: found, siteUrl: siteUrl.trim().replace(TRAILING_SLASHES, '') };
  }

  // The site the tickets of a Tickets connector are on, its URL: null for none.
  siteUrlOf(connection: TrackerConnection | null): string | null {
    return connection && this.sites.siteOf(connection);
  }

  // The page of a ticket on a site of a tracker, with the slots of its key (TicketUrlTemplate), as
  // the tracker's adapter answers it; null for no site, or a tracker the service has no adapter for.
  ticketUrlTemplateOf(at: TrackerAt): TicketUrlTemplate | null {
    const found = this.at(at);
    return found && found.tracker.ticketUrlTemplate(found.siteUrl);
  }

  // The page of a ticket of a project's Tickets connector; null when its site is not known.
  ticketUrlTemplateOfConnection(connection: TrackerConnection | null): TicketUrlTemplate | null {
    return this.ticketUrlTemplateOf({
      tracker: connection?.tracker ?? '',
      siteUrl: this.siteUrlOf(connection) ?? '',
    });
  }

  // The tracker and the site of a project's Tickets; refused when it has none, when its connector
  // has no site URL, or is of a tracker with no adapter (TrackerSitesUtils.unreadableOf).
  siteOf({ projectName, tickets }: TrackerSite): TrackerOfProject {
    const siteUrl = this.siteUrlOf(tickets);
    return (
      this.at({ tracker: tickets?.tracker ?? '', siteUrl: siteUrl ?? '' }) ??
      raise(this.sites.unreadableOf({ projectName, tickets, siteUrl }))
    );
  }
}
