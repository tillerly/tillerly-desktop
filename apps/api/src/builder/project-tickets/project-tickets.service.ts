import { ConnectorCatalogueUtils } from '../../connectors/utils/connector-catalogue.utils';
import { Injectable } from '@nestjs/common';
import { assertFound, assertNoRefusal } from '../../common/assert';
import type { TtlEntry } from '../../common/common.interface';
import type {
  TicketTrackerShape,
  TrackerOfProject,
} from '../../connectors/trackers/trackers.interface';
import type { TrackerKind, TrackerAccount } from '../../connectors/trackers/trackers.types';
import { TicketTrackersService } from '../../connectors/trackers/ticket-trackers.service';
import { CodeHostsService } from '../../connectors/code-hosts/code-hosts.service';
import { TrackerSprintsUtils } from '../../connectors/trackers/utils/tracker-sprints.utils';
import type { PlannedTicketRef } from '../../plans/plans.interface';
import { PlanQueriesService } from '../../plans/plan-queries.service';
import { PlansService } from '../../plans/plans.service';
import { ResolversNeedEnabledProject, UnknownRepository } from '../../projects/projects.errors';
import { ProjectsService } from '../../projects/projects.service';
import { TicketQueriesService } from '../../work/tickets/ticket-queries.service';
import { TicketSessionsUtils } from '../../work/tickets/utils/ticket-sessions.utils';
import { BuilderTicketRepository } from '../builder-ticket.repository';
import { ACCOUNT_CACHE_TTL_MS, BUILDER_PLAN_ORIGIN } from './project-tickets.constants';
import {
  EpicNotStartable,
  TicketNotOfRepository,
  TicketOfAPlan,
  BranchNotOnCodeHost,
} from './project-tickets.errors';
import type {
  AdmittedTicket,
  StartBranchFacts,
  ProjectTicketFacts,
  ProjectTicketsRequest,
  SitedTicket,
  TicketSource,
  TicketSourceGroup,
} from './project-tickets.interface';
import type { BuilderTicketRef } from '../builder.interface';
import type { StartBuilderTicketBody } from '../builder.types';
import { RepositoryMatchUtils } from '../../projects/utils/repository-match.utils';
import { TicketSourcesUtils } from './utils/ticket-sources.utils';
import { StartBranchRulesUtils } from './utils/start-branch-rules.utils';
import { TicketBranchUtils } from '../../work/tickets/utils/ticket-branch.utils';
import { ImportedTicketUtils } from '../../plans/utils/imported-ticket.utils';
import type { ProjectRecord } from '../../projects/projects.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import { TtlCacheUtils } from '../../common/utils/ttl-cache.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { ProjectTicketsView, ProjectTicketView, SiteAccount } from './project-tickets.types';

// The tickets of the member's projects, which Start puts in the Builder (the Builder lists
// the open tickets of the enabled projects, each read with its Tickets filter). Nothing here names
// a tracker: each one is a TicketTracker adapter.
@Injectable()
export class ProjectTicketsService {
  private readonly accounts = new Map<string, TtlEntry<Promise<TrackerAccount | null>>>();

  constructor(
    private readonly projects: ProjectsService,
    private readonly plans: PlansService,
    private readonly planQueries: PlanQueriesService,
    private readonly resolverTickets: TicketQueriesService,
    private readonly builderTickets: BuilderTicketRepository,
    private readonly trackers: TicketTrackersService,
    private readonly ticketSources: TicketSourcesUtils,
    private readonly matches: RepositoryMatchUtils,
    private readonly sprints: TrackerSprintsUtils,
    private readonly sessions: TicketSessionsUtils,
    private readonly caches: TtlCacheUtils,
    private readonly codeHosts: CodeHostsService,
    private readonly startBranches: StartBranchRulesUtils,
    private readonly branches: TicketBranchUtils,
    private readonly imports: ImportedTicketUtils,
    private readonly optional: OptionalUtils,
    private readonly catalogue: ConnectorCatalogueUtils,
  ) {}

  // The tickets of the enabled projects, each read with its own filter on the site of its Tickets
  // connector. One search per site, through the site's tracker; the newest first. A site that
  // cannot be read is named, and the others are still listed; so is a project that cannot be read,
  // and the others of its site are.
  async list({ includeDone, viewer }: ProjectTicketsRequest): Promise<ProjectTicketsView> {
    const projects = await this.projects.enabledProjects(viewer);
    const { sources, unconfigured } = this.ticketSources.sourcesOf(
      projects.map((project) => ({
        project,
        siteUrl: this.trackers.siteUrlOf(project.connectors.tickets),
        keyAccepted: this.trackers.acceptsProjectKey({
          tracker: project.connectors.tickets?.tracker ?? null,
          projectKey: project.connectors.tickets?.projectKey ?? null,
        }),
        codeHost: this.codeHosts.refOf(project.codeHost),
        ticketsKey: this.catalogue.guidanceOf(project.connectors.tickets?.connectorKey ?? '')
          .ticketsKey,
      })),
    );
    const groups = this.ticketSources.bySite(sources);
    const settled = await Promise.allSettled(
      groups.map(({ tracker, siteUrl, sources }) =>
        this.readerOf(tracker).ticketsOf(viewer, { siteUrl, sources, includeDone }),
      ),
    );
    const read = this.ticketSources.outcomesOf(groups, settled);
    const tickets = this.ticketSources
      .onceEach(
        read.answers.flatMap(({ tracker, siteUrl, tickets }) =>
          tickets.map((ticket) => ({
            ticket,
            site: {
              tracker,
              siteUrl,
              ticketUrlTemplate: this.trackers.ticketUrlTemplateOf({ tracker, siteUrl }),
            },
          })),
        ),
      )
      .sort((a, b) => (b.ticket.updated ?? '').localeCompare(a.ticket.updated ?? ''));
    const [views, accounts] = await Promise.all([
      this.viewsOf(viewer, tickets, sources),
      this.accountsOf(viewer, groups),
    ]);
    return {
      queries: read.queries,
      tickets: views,
      truncated: read.answers.some((answer) => answer.truncated),
      accounts,
      unconfigured: [
        unconfigured,
        this.ticketSources.unreadOf({ sources, answers: read.answers }),
        this.ticketSources.readingNoneOf({ sources, answers: read.answers, tickets: views }),
      ].flat(),
      failures: read.failures,
    };
  }

  // The checks a ticket passes before Start puts it in the Builder: the repository is there and
  // enabled, the ticket is not of a plan, not an epic, and is of the tracker's project of the
  // repository's Tickets — its label is not asked (D132). The ticket is read once, on the site of the
  // repository's Tickets connector, which is then the ticket's site.
  // The ticket is read with the credential of the member who starts it (D31).
  async admit(input: StartBuilderTicketBody, owner: OwnerRef): Promise<AdmittedTicket> {
    const found = await this.projects.findRecord(owner, input.projectId);
    const project = assertFound(found?.present ? found : null, () => new UnknownRepository());
    assertNoRefusal(project.enabled ? null : new ResolversNeedEnabledProject(project.name));
    const [planned] = await this.plannedOf(owner, input.key);
    assertNoRefusal(
      planned ? new TicketOfAPlan(input.key, planned.position, planned.planTitle) : null,
    );
    const { tracker, siteUrl } = this.trackers.siteOf({
      tickets: project.connectors.tickets,
      projectName: project.name,
    });
    const ticket = await tracker.ticket(owner, { key: input.key, siteUrl });
    assertNoRefusal(ticket.isEpic ? new EpicNotStartable(input.key) : null);
    const belongs = this.matches
      .matchesOf({ ticket, rules: await this.projects.repositoryRules(owner) })
      .some(({ rule }) => rule.id === project.id);
    assertNoRefusal(
      belongs
        ? null
        : new TicketNotOfRepository(
            input.key,
            project.name,
            project.connectors.tickets?.projectKey ?? '',
          ),
    );
    // An existing branch chosen for it (D136), read on the code host with the starter's credential.
    for (const branch of this.optional.listOf(input.branch)) {
      assertNoRefusal(
        this.startBranches.refusalOf(await this.branchFactsOf(owner, project, input.key, branch)),
      );
    }
    return { project, ticket };
  }

  private async branchFactsOf(
    owner: OwnerRef,
    project: ProjectRecord,
    key: string,
    branch: string,
  ): Promise<StartBranchFacts> {
    const repo = assertFound(
      project.codeHostRepo,
      () => new BranchNotOnCodeHost(branch, project.name),
    );
    const host = this.codeHosts.of(project.codeHost);
    const [onCodeHost, destinationOf, claimedBy, chosenBy, own] = await Promise.all([
      host.branchExists(owner, { repo, branch }),
      host.openPullRequestInto(owner, { repo, branch }),
      this.resolverTickets.keyOnBranch(owner, branch),
      this.planQueries.keyChosenOnBranch(owner, branch),
      this.resolverTickets.findByKey(owner, { projectId: project.id, key }),
    ]);
    return {
      key,
      branch,
      projectName: project.name,
      onCodeHost,
      baseBranch: project.baseBranch,
      destinationOf,
      heldBy: claimedBy ?? chosenBy,
      ownOpenBranch: this.startBranches.openBranchOf(own),
    };
  }

  // The plan a key is a ticket of. The Builder's own plan of a key no Builder ticket holds — Start
  // admits only such a key — was left by a cancel that failed after its Builder ticket was deleted:
  // the starter's is discarded, with its sessions, so that the key starts again. Another member's is
  // theirs (D68): it stays, and refuses the start as any plan's ticket does.
  private async plannedOf(owner: OwnerRef, key: string): Promise<PlannedTicketRef[]> {
    const planned = await this.planQueries.plannedTickets(owner, [key]);
    const left = planned.filter(
      (ref) => ref.origin === BUILDER_PLAN_ORIGIN && ref.planOwnerId === owner.memberId,
    );
    for (const { planId } of left) {
      await this.plans.discard(owner, planId);
    }
    return planned.filter((ref) => !left.includes(ref));
  }

  // The adapter of a tracker; one the service has no adapter for fails its site, not the list.
  private readerOf(tracker: TrackerKind): Pick<TicketTrackerShape, 'ticketsOf'> {
    return (
      this.trackers.of(tracker) ?? {
        ticketsOf: () => Promise.reject(new Error(`No adapter reads ${tracker}`)),
      }
    );
  }

  // Each ticket with its repositories, its plan, its Builder ticket and its resolver.
  private async viewsOf(
    viewer: OwnerRef,
    issues: SitedTicket[],
    sources: TicketSource[],
  ): Promise<ProjectTicketView[]> {
    const keys = issues.map(({ ticket }) => ticket.key);
    const [planTickets, tracked, builderTickets] = await Promise.all([
      this.planQueries.plannedTickets(viewer, keys),
      this.resolverTickets.sessionsByKeys(viewer, keys),
      this.builderTickets.refsOf(viewer, keys),
    ]);
    return issues.map((issue) =>
      this.ticketOf(issue, { sources, planTickets, tracked, builderTickets }),
    );
  }

  private ticketOf(
    { ticket: issue, site }: SitedTicket,
    { sources, planTickets, tracked, builderTickets }: ProjectTicketFacts,
  ): ProjectTicketView {
    const { parentKey, parentSummary, ...fields } = issue;
    const planTicket = planTickets.find((ticket) => ticket.ticketKey === issue.key);
    const held = tracked.find((ticket) => ticket.key === issue.key) ?? null;
    return {
      ...fields,
      site,
      epicKey: parentKey,
      epicSummary: parentSummary,
      sprint: this.sprints.currentSprintOf(issue.sprints),
      repositories: this.matches
        .matchesOf({ ticket: issue, rules: this.ticketSources.rulesAt(sources, site) })
        .map(({ rule, read }) => ({ id: rule.id, name: rule.name, read, codeHost: rule.codeHost })),
      newBranch: this.branches.newBranchOf({
        key: issue.key,
        type: this.imports.typeOf(issue.issueType),
        tracker: this.trackers.of(site.tracker),
      }),
      plan: planTicket
        ? {
            id: planTicket.planId,
            title: planTicket.planTitle,
            position: planTicket.position,
            projectName: planTicket.projectName,
          }
        : null,
      builder: this.builderRefOf(issue.key, builderTickets),
      tracked: held
        ? {
            id: held.id,
            projectId: held.projectId,
            projectName: held.projectName,
            slot: held.slot,
            status: held.status,
            pullRequestId: held.pullRequestId,
            resumeAs: this.sessions.resumeAsOf({
              status: held.status,
              headBuild: held.headBuild,
              sessions: held.sessions.map((session) => session.status),
            }),
          }
        : null,
    };
  }

  private builderRefOf(key: string, builderTickets: BuilderTicketRef[]): { id: string } | null {
    const found = builderTickets.find((ticket) => ticket.key === key);
    return found ? { id: found.id } : null;
  }

  // The viewer's account on each site read, each its own: an id of one tracker is no account on
  // another. One request per site, cached; a site that does not answer has none, and the others do.
  private accountsOf(
    viewer: OwnerRef,
    groups: readonly TicketSourceGroup[],
  ): Promise<SiteAccount[]> {
    return Promise.all(
      groups.map(async ({ tracker, siteUrl }) => ({
        tracker,
        siteUrl,
        account: await this.myself(viewer, this.trackers.at({ tracker, siteUrl })),
      })),
    );
  }

  // The viewer's account on the site, cached per member, tracker and site: the account of a token does not
  // change between two refreshes of the list.
  private async myself(
    viewer: OwnerRef,
    at: TrackerOfProject | null,
  ): Promise<TrackerAccount | null> {
    if (!at) {
      return null;
    }
    return this.caches.kept(
      this.accounts,
      `${viewer.memberId} ${at.tracker.kind} ${at.siteUrl}`,
      () => at.tracker.myself(viewer, { siteUrl: at.siteUrl }).catch(() => null),
      { ttlMs: ACCOUNT_CACHE_TTL_MS },
    );
  }
}
