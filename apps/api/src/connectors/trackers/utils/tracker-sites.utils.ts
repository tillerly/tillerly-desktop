import { Injectable } from '@nestjs/common';
import { TRAILING_SLASHES } from '../../../common/common.constants';
import { SiteUrlUtils } from '../../../common/utils/site-url.utils';
import type { Rule } from '../../../common/common.interface';
import type { DomainError } from '../../../common/domain-error';
import { NoTicketTracker, TicketSiteNotSet } from '../trackers.errors';
import type { ConnectorForUse } from '../../connectors.interface';
import type { TrackerConnection, UnreadableTrackerFacts } from '../trackers.interface';

// Why a project's tickets cannot be read, the first row that does not hold: no Tickets connector
// (or one that is no tracker), then a connector with no site URL. What is left is a tracker the
// service has no adapter for.
const UNREADABLE_RULES: readonly Rule<UnreadableTrackerFacts, DomainError>[] = [
  {
    holds: ({ tickets }) => Boolean(tickets?.tracker),
    refusal: ({ projectName }) => new NoTicketTracker(projectName),
  },
  {
    holds: ({ siteUrl }) => siteUrl !== null,
    refusal: ({ tickets, projectName }) =>
      new TicketSiteNotSet(tickets?.connectorName ?? '', projectName),
  },
];

// Every connector of a tracker is a site: its URL is the site it reads and links to, the
// built-in one's as a human added one's. A site is compared without its trailing slashes, in any
// case.
@Injectable()
export class TrackerSitesUtils {
  constructor(private readonly urls: SiteUrlUtils) {}

  // The connector whose URL is the site: the one a human added first, when the built-in connector
  // has the same URL. None for a site no connector names, nor for no site.
  connectorFor(
    siteUrl: string | null,
    connectors: readonly ConnectorForUse[],
  ): ConnectorForUse | null {
    const site = this.urls.keyOf(siteUrl);
    const ofTheSite = connectors.filter(
      (connector) => site !== '' && this.urls.keyOf(connector.url) === site,
    );
    return ofTheSite.find((connector) => !connector.builtIn) ?? ofTheSite[0] ?? null;
  }

  // The site of a connector of a tracker: its own URL, nothing else; null when it has none.
  siteOf(connection: TrackerConnection): string | null {
    return connection.url?.trim().replace(TRAILING_SLASHES, '') || null;
  }

  // The refusal of a project whose tickets cannot be read.
  unreadableOf(facts: UnreadableTrackerFacts): DomainError {
    return (
      UNREADABLE_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ??
      new NoTicketTracker(facts.projectName)
    );
  }
}
