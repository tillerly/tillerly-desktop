import { Injectable } from '@nestjs/common';
import { TRAILING_SLASHES } from '../../../common/common.constants';
import type { Rule } from '../../../common/common.interface';
import { ErrorUtils } from '../../../common/utils/error.utils';
import type { TrackerSearchAnswer } from '../../../connectors/trackers/trackers.interface';
import type {
  AnsweredSources,
  ReadingNoneFacts,
  SitedProject,
  SitedSearchAnswer,
  SitedTicket,
  TicketSource,
  TicketSourceGroup,
  TicketSourceOutcomes,
  TicketSiteRule,
  TicketSources,
} from '../project-tickets.interface';
import type { UnconfiguredReason, TicketSite, UnconfiguredProject } from '../project-tickets.types';

// Why a project is no source, the first row that does not hold: it has no Tickets connector (or one
// that is no tracker), its connector's site is not known, its Tickets name no tracker's project, or
// one of another shape than its tracker's.
const UNCONFIGURED_RULES: readonly Rule<SitedProject, UnconfiguredReason>[] = [
  {
    holds: ({ project }) => Boolean(project.connectors.tickets?.tracker),
    refusal: () => 'noTickets',
  },
  { holds: ({ siteUrl }) => Boolean(siteUrl), refusal: () => 'noSite' },
  {
    holds: ({ project }) => Boolean(project.connectors.tickets?.projectKey),
    refusal: () => 'noTicketsKey',
  },
  { holds: ({ keyAccepted }) => keyAccepted, refusal: () => 'badTicketsKey' },
];
const READS_NO_TICKET: UnconfiguredReason = 'readsNoTicket';
const NOT_READ: UnconfiguredReason = 'notRead';

// Where the tickets of the enabled projects are read: the tracker and the site of each project's
// Tickets connector, its project key and its label. A project that cannot be read (UNCONFIGURED_RULES)
// is not, and is named; so is one its tracker refused to read while its site answered, and one whose
// filter read nothing (D132). One project never fails another's read.
@Injectable()
export class TicketSourcesUtils {
  constructor(private readonly errors: ErrorUtils) {}

  sourcesOf(projects: readonly SitedProject[]): TicketSources {
    return {
      sources: projects.flatMap((sited) =>
        this.reasonOf(sited) === null ? this.sourceOf(sited) : [],
      ),
      unconfigured: projects.flatMap((sited) => {
        const reason = this.reasonOf(sited);
        return reason === null
          ? []
          : [
              {
                id: sited.project.id,
                name: sited.project.name,
                reason,
                ticketsKey: sited.ticketsKey,
              },
            ];
      }),
    };
  }

  // Each ticket once, by its site and its key, at its first place: two projects whose filters read
  // one repository — shop's Issues repository is storefront's own — search it twice, and its ticket is
  // one, which every project whose filter reads it can start in.
  onceEach(read: readonly SitedTicket[]): SitedTicket[] {
    const keys = read.map(({ site, ticket }) => `${this.siteKeyOf(site)} ${ticket.key}`);
    const isFirstOfItsKey = (index: number): boolean => keys.indexOf(keys[index]) === index;
    return read.filter((_sited, index) => isFirstOfItsKey(index));
  }

  // The sources read in one search: the same tracker on the same site, in their order.
  bySite(sources: readonly TicketSource[]): TicketSourceGroup[] {
    const groups = new Map<string, TicketSourceGroup>();
    for (const source of sources) {
      const site = this.siteKeyOf(source);
      const group = groups.get(site) ?? {
        tracker: source.tracker,
        siteUrl: source.siteUrl,
        sources: [],
      };
      groups.set(site, {
        tracker: group.tracker,
        siteUrl: group.siteUrl,
        sources: group.sources.concat(source),
      });
    }
    return Array.from(groups.values());
  }

  // The rules of the projects read on a site: where a ticket read there can start (D132), each with
  // the code host of its repository.
  rulesAt(sources: readonly TicketSource[], site: TicketSite): TicketSiteRule[] {
    return sources
      .filter((source) => this.sameSite(source, site))
      .map((source) => ({
        id: source.projectId,
        name: source.projectName,
        projectKey: source.projectKey,
        label: source.label,
        codeHost: source.codeHost,
      }));
  }

  // The projects whose filter read no ticket on a site read whole — answered, not truncated —: a
  // filter that names nothing, a mistyped label most often (D132). A site cut short or failed says
  // nothing of its projects, nor does a project its tracker did not read (unreadOf).
  readingNoneOf({ sources, answers, tickets }: ReadingNoneFacts): UnconfiguredProject[] {
    const whole = answers.filter((answer) => !answer.truncated);
    const read = new Set(
      tickets.flatMap((ticket) =>
        ticket.repositories.filter((ref) => ref.read).map((ref) => ref.id),
      ),
    );
    return sources
      .filter(
        (source) =>
          whole.some((answer) => this.sameSite(answer, source)) &&
          !this.isUnread(source, answers) &&
          !read.has(source.projectId),
      )
      .map((source) => this.unconfiguredOf(source, READS_NO_TICKET));
  }

  // The projects of a site that answered whose own read its tracker refused: their tickets are
  // missing, the others' listed.
  unreadOf({ sources, answers }: AnsweredSources): UnconfiguredProject[] {
    return sources
      .filter((source) => this.isUnread(source, answers))
      .map((source) => this.unconfiguredOf(source, NOT_READ));
  }

  // The answer of each site, in the order of the groups: a site that failed is named with why, and
  // its tickets are missing.
  outcomesOf(
    groups: readonly TicketSourceGroup[],
    settled: readonly PromiseSettledResult<TrackerSearchAnswer>[],
  ): TicketSourceOutcomes {
    return groups.reduce<TicketSourceOutcomes>(
      (outcomes, { tracker, siteUrl }, index) => {
        const result = settled[index];
        return result?.status === 'fulfilled'
          ? {
              answers: outcomes.answers.concat({
                tracker,
                siteUrl,
                query: result.value.query,
                tickets: result.value.tickets,
                truncated: result.value.truncated,
                unread: result.value.unread,
              }),
              queries: outcomes.queries.concat({ tracker, siteUrl, query: result.value.query }),
              failures: outcomes.failures,
            }
          : {
              answers: outcomes.answers,
              queries: outcomes.queries,
              failures: outcomes.failures.concat({
                tracker,
                siteUrl,
                message: this.errors.messageOf(result?.reason),
              }),
            };
      },
      { answers: [], queries: [], failures: [] },
    );
  }

  private sameSite(a: TicketSite, b: TicketSite): boolean {
    return this.siteKeyOf(a) === this.siteKeyOf(b);
  }

  // A site as one key: its tracker and its URL.
  private siteKeyOf({ tracker, siteUrl }: TicketSite): string {
    return `${tracker} ${siteUrl}`;
  }

  // Its site answered, and named it among the projects it could not read.
  private isUnread(source: TicketSource, answers: readonly SitedSearchAnswer[]): boolean {
    return answers.some(
      (answer) => this.sameSite(answer, source) && answer.unread.includes(source.projectKey),
    );
  }

  private unconfiguredOf(source: TicketSource, reason: UnconfiguredReason): UnconfiguredProject {
    return {
      id: source.projectId,
      name: source.projectName,
      reason,
      ticketsKey: source.ticketsKey,
    };
  }

  // Why a project cannot be read; null when it can.
  private reasonOf(sited: SitedProject): UnconfiguredReason | null {
    return UNCONFIGURED_RULES.find((rule) => !rule.holds(sited))?.refusal(sited) ?? null;
  }

  // The source of a project that can be read (reasonOf is null): its tracker, its site, its filter.
  private sourceOf({ project, siteUrl, codeHost, ticketsKey }: SitedProject): TicketSource[] {
    const tickets = project.connectors.tickets;
    return tickets?.tracker && siteUrl && tickets.projectKey
      ? [
          {
            projectId: project.id,
            projectName: project.name,
            codeHost,
            tracker: tickets.tracker,
            siteUrl: siteUrl.replace(TRAILING_SLASHES, ''),
            projectKey: tickets.projectKey,
            label: tickets.label,
            ticketsKey,
          },
        ]
      : [];
  }
}
