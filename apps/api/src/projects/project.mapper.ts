import { Injectable } from '@nestjs/common';
import type { RunnerAskTimes } from '../runners/runners.interface';
import type { RunnerAnswer } from '../runners/runners.types';
import { PROJECT_ACTOR_TYPES } from '../actors/actor-definitions.constants';
import { projectActorTypeSchema } from '../actors/actors.validators';
import type {
  BranchPage,
  CodeHostRepository,
  PullRequest,
  RepositoryPage,
} from '../connectors/code-hosts/code-hosts.interface';
import { storedTrackerSchema } from '../connectors/trackers/trackers.validators';
import type { ConnectorRole } from '../connectors/integrations/integrations.types';
import type { Prisma } from '../generated/prisma/client';
import { ACTIVE_RUN_STATUSES } from '../runs/runs.constants';
import { CLOSED_TICKET_STATUSES } from '../work/work.constants';
import type { CheckoutProject } from '@tillerly/runner/protocol/projects/projects.interface';
import type {
  ActiveTriageRecord,
  ConnectionWrite,
  ImportedProject,
  ProjectActor,
  ProjectConfigurationRecord,
  ProjectConnection,
  ProjectConnections,
  ProjectListing,
  ProjectRecord,
  ProjectViewFacts,
  RepositoryRule,
  ScanState,
} from './projects.interface';
import { FOLLOW_COMMENTS_ACTOR, NO_ROLE_FIELDS, TRIAGE_ACTOR } from './projects.constants';
import type {
  ProjectConnectionsBody,
  ActiveTriageView,
  BranchesView,
  ImportablePage,
  ProjectConnectionView,
  ProjectView,
  ScanFinding,
  ScanView,
} from './projects.types';
import type {
  ConfigurationRow,
  ConnectionRow,
  LastTriageRow,
  ProjectActorRow,
  ProjectListingRow,
  ProjectOfRepositoryRow,
  ProjectRow,
} from './prisma/prisma-project.types';
import {
  TriageScheduleMapper,
  triageScheduleSelect,
} from '../triage-schedules/triage-schedule.mapper';
import { ScheduleUtils } from '../triage-schedules/utils/schedule.utils';

// A project between its rows and what the projects module answers: the selects of its reads, and
// ProjectMapper, which builds its record, its listing, its configuration, the scan's view, the
// project a job names, its repository rules and what an import saves.
//
// The connector of a role, with what the agents and the tracker's adapter read of it.
export const connectionSelect = {
  role: true,
  projectKey: true,
  label: true,
  adrLocation: true,
  domainLocation: true,
  connector: {
    select: { id: true, key: true, name: true, tracker: true, builtIn: true, url: true },
  },
} satisfies Prisma.ProjectConnectorSelect;

export const projectSelect = {
  id: true,
  memberId: true,
  name: true,
  path: true,
  remoteUrl: true,
  codeHost: true,
  codeHostRepo: true,
  baseBranch: true,
  chosenBaseBranch: true,
  enabled: true,
  present: true,
  connectors: { select: connectionSelect },
} satisfies Prisma.ProjectSelect;

export const configurationSelect = {
  id: true,
  actorId: true,
  followComments: true,
  actor: { select: { type: true } },
} satisfies Prisma.ProjectConfigurationSelect;

// The page of a project as a member sees it: its configurations, the member's triage schedule (the
// triage schedules' select, a read of their table), and what waits in it.
export const projectListingSelectOf = (memberId: string) =>
  ({
    ...projectSelect,
    configurations: {
      select: configurationSelect,
      where: { actor: { type: { in: [...PROJECT_ACTOR_TYPES] } } },
    },
    triageSchedules: { where: { memberId }, select: triageScheduleSelect, take: 1 },
    // Its triage queued or running now: one at a time (runs_one_active_per_slot_key).
    runs: {
      where: { status: { in: [...ACTIVE_RUN_STATUSES] }, actor: { type: TRIAGE_ACTOR } },
      select: { id: true, trigger: true, queuedAt: true, startedAt: true },
      take: 1,
    },
    _count: {
      select: {
        tickets: { where: { status: { notIn: [...CLOSED_TICKET_STATUSES] } } },
        humanActions: { where: { done: false } },
      },
    },
  }) satisfies Prisma.ProjectSelect;

export const projectActorSelect = { id: true, type: true } satisfies Prisma.ActorSelect;

// A project as the import dialog matches it to a repository of the code host.
export const projectOfRepositorySelect = {
  id: true,
  codeHostRepo: true,
} satisfies Prisma.ProjectSelect;

@Injectable()
export class ProjectMapper {
  // What a body asks of each role: undefined leaves it, null removes it. Only Tickets has a filter —
  // its project as the tracker resolved it (TicketTrackersService.projectKeyOf) —, only
  // Documentation its two pages.
  private readonly writes: Record<
    ConnectorRole,
    (body: ProjectConnectionsBody, ticketsKey: string | null) => ConnectionWrite | null
  > = {
    tickets: ({ tickets }, ticketsKey) =>
      tickets === undefined
        ? null
        : {
            role: 'tickets',
            connectorId: tickets?.connectorId ?? null,
            projectKey: ticketsKey,
            label: tickets?.label || null,
            adrLocation: NO_ROLE_FIELDS.adrLocation,
            domainLocation: NO_ROLE_FIELDS.domainLocation,
          },
    documentation: ({ documentation }) =>
      documentation === undefined
        ? null
        : {
            ...NO_ROLE_FIELDS,
            role: 'documentation',
            connectorId: documentation?.connectorId ?? null,
            adrLocation: documentation?.adrLocation ?? null,
            domainLocation: documentation?.domainLocation ?? null,
          },
    logs: ({ logs }) =>
      logs === undefined
        ? null
        : { ...NO_ROLE_FIELDS, role: 'logs', connectorId: logs?.connectorId ?? null },
  };

  constructor(
    private readonly schedule: ScheduleUtils,
    private readonly schedules: TriageScheduleMapper,
  ) {}

  // The last listing of a member's folder as Settings › Projects reads it: whether its answer is
  // awaited, and what it came to.
  toScanView({ answeredAt, result, failure }: ScanState, answer: RunnerAnswer): ScanView {
    return { answer, answeredAt: answeredAt?.toISOString() ?? null, result, failure };
  }

  // A member's last listing as the API keeps it: the dates of its ask (D194) and what it came to.
  toScanState(times: RunnerAskTimes, finding: ScanFinding): ScanState {
    return {
      askedAt: times.askedAt,
      answeredAskAt: times.answeredAskAt,
      answeredAt: times.answeredAt,
      result: finding.result,
      failure: finding.failure,
    };
  }

  // Its base branch is the one its member chose, else the one a scan or an import read (D120): the
  // column base_branch is the detected one.
  toRecord({ connectors, baseBranch, chosenBaseBranch, ...row }: ProjectRow): ProjectRecord {
    return {
      ...row,
      baseBranch: chosenBaseBranch ?? baseBranch,
      detectedBaseBranch: baseBranch,
      chosenBaseBranch,
      connectors: this.toConnections(connectors),
    };
  }

  // The branches a project's base branch is chosen from (D120), as the code host listed them.
  toBranchesView(
    { branches, nextCursor }: BranchPage,
    openPullRequests: readonly PullRequest[],
  ): BranchesView {
    return {
      branches: branches.map(({ name, committedOn }) => ({
        name,
        committedOn,
        pullRequestId: openPullRequests.find((pr) => pr.sourceBranch === name)?.id ?? null,
      })),
      nextCursor,
    };
  }

  // A project as a job names it: what a Runner on another machine needs to find or clone it — its
  // clone made from the URL its code host gives, its working tree on its base branch (D83). Its git
  // runs with the machine's login: the SSH key of the project's code host account is sent once a
  // project is bound to an account (T2 of "Several code host accounts per member").
  toCheckoutProject(
    { id, name, remoteUrl, baseBranch }: ProjectRecord,
    cloneUrl: string | null,
  ): CheckoutProject {
    return { id, name, remoteUrl, cloneUrl, baseBranch, sshKeyPath: null };
  }

  // The connectors a project chose, whatever their role.
  connectionsOf({ connectors }: ProjectRecord): ProjectConnection[] {
    return [connectors.tickets, connectors.documentation, connectors.logs].flatMap((connection) =>
      connection ? [connection] : [],
    );
  }

  toConfiguration(row: ConfigurationRow): ProjectConfigurationRecord {
    const { actor, ...configuration } = row;
    return { ...configuration, actorType: actor.type };
  }

  toListing(row: ProjectListingRow, lastTriageAt: Date | null): ProjectListing {
    const { configurations, triageSchedules, runs, _count, ...project } = row;
    return {
      ...this.toRecord(project),
      configurations: configurations.map((configuration) => this.toConfiguration(configuration)),
      triageSchedule:
        triageSchedules.map((schedule) => this.schedules.toRecord(schedule))[0] ?? null,
      lastTriageAt,
      activeTriage: runs.map((run) => this.toActiveTriage(run))[0] ?? null,
      openTickets: _count.tickets,
      openHumanActions: _count.humanActions,
    };
  }

  // Only the actors a project schedules are read: the type is one of theirs.
  toProjectActor(row: ProjectActorRow): ProjectActor {
    return { id: row.id, type: projectActorTypeSchema.parse(row.type) };
  }

  toIdsByRepository(rows: ProjectOfRepositoryRow[]): ReadonlyMap<string, string> {
    return new Map(
      rows.flatMap(({ id, codeHostRepo }) => (codeHostRepo ? [[codeHostRepo, id] as const] : [])),
    );
  }

  toLastTriages(rows: LastTriageRow[]): Map<string, Date> {
    return new Map(
      rows.flatMap(({ projectId, _max }) =>
        projectId && _max.finishedAt ? [[projectId, _max.finishedAt] as const] : [],
      ),
    );
  }

  // A project's rule is its Tickets filter: a project without Tickets, or whose Tickets name no
  // project, owns no ticket.
  toRules(project: ProjectRecord): RepositoryRule[] {
    const tickets = project.connectors.tickets;
    return tickets?.projectKey
      ? [
          {
            id: project.id,
            name: project.name,
            projectKey: tickets.projectKey,
            label: tickets.label,
          },
        ]
      : [];
  }

  // The roles a body changes, in the order of the roles, with the project its Tickets are read in.
  toConnectionWrites(
    body: ProjectConnectionsBody | undefined,
    ticketsKey: string | null,
  ): ConnectionWrite[] {
    return Object.values(this.writes).flatMap((write) => {
      const change = body && write(body, ticketsKey);
      return change ? [change] : [];
    });
  }

  // The connectors a body names, in the order of the roles; none for a role it leaves or removes.
  connectorIdsOf(body: ProjectConnectionsBody | undefined): string[] {
    return [body?.tickets, body?.documentation, body?.logs].flatMap((connection) =>
      connection ? [connection.connectorId] : [],
    );
  }

  // A page of the code host's repositories, each with the member's project of it when there is one.
  toImportablePage(
    { repositories, nextCursor }: RepositoryPage,
    projectIds: ReadonlyMap<string, string>,
    hosts: Pick<ImportablePage, 'codeHost' | 'codeHosts'>,
  ): ImportablePage {
    return {
      codeHost: hosts.codeHost,
      codeHosts: hosts.codeHosts,
      repositories: repositories.map((repository) => ({
        slug: repository.slug,
        name: repository.name,
        mainBranch: repository.mainBranch,
        updatedOn: repository.updatedOn,
        projectId: projectIds.get(repository.slug) ?? null,
      })),
      nextCursor,
    };
  }

  // What an import saves of a repository its code host answered: never what the browser sent.
  toImported(repository: CodeHostRepository, codeHost: string): ImportedProject {
    return {
      name: repository.name,
      remoteUrl: repository.remoteUrl,
      codeHost,
      codeHostRepo: repository.slug,
      baseBranch: repository.mainBranch,
    };
  }

  toView(
    project: ProjectListing,
    { ticketsSite, ticketUrlTemplate }: ProjectViewFacts,
  ): ProjectView {
    const { tickets, documentation } = project.connectors;
    return {
      id: project.id,
      name: project.name,
      path: project.path,
      remoteUrl: project.remoteUrl,
      codeHostRepo: project.codeHostRepo,
      baseBranch: project.baseBranch,
      detectedBaseBranch: project.detectedBaseBranch,
      chosenBaseBranch: project.chosenBaseBranch,
      enabled: project.enabled,
      present: project.present,
      connectors: {
        tickets: tickets && {
          ...this.toConnectionView(tickets),
          tracker: tickets.tracker,
          siteUrl: ticketsSite,
          ticketUrlTemplate,
          projectKey: tickets.projectKey,
          label: tickets.label,
        },
        documentation: documentation && {
          ...this.toConnectionView(documentation),
          adrLocation: documentation.adrLocation,
          domainLocation: documentation.domainLocation,
        },
        logs: project.connectors.logs && this.toConnectionView(project.connectors.logs),
      },
      triage: {
        everyHours: this.schedule.everyHoursOf(project.triageSchedule),
        maxWindowHours: this.schedule.windowOf(project.triageSchedule),
        nextRunAt: project.triageSchedule?.nextRunAt?.toISOString() ?? null,
        lastRunAt: project.lastTriageAt?.toISOString() ?? null,
        active: project.activeTriage && this.toActiveTriageView(project.activeTriage),
      },
      followComments: this.configurationOf(project, FOLLOW_COMMENTS_ACTOR)?.followComments ?? true,
      openTickets: project.openTickets,
      openHumanActions: project.openHumanActions,
    };
  }

  // The triage queued or running: at work once started, since its start or, while it waits, its
  // queueing.
  private toActiveTriage(run: ProjectListingRow['runs'][number]): ActiveTriageRecord {
    return {
      runId: run.id,
      trigger: run.trigger,
      status: run.startedAt === null ? 'queued' : 'running',
      since: run.startedAt ?? run.queuedAt,
    };
  }

  private toActiveTriageView(active: ActiveTriageRecord): ActiveTriageView {
    return {
      runId: active.runId,
      trigger: active.trigger,
      status: active.status,
      since: active.since.toISOString(),
    };
  }

  private toConnectionView(connection: ProjectConnection): ProjectConnectionView {
    return {
      connectorId: connection.connectorId,
      connectorKey: connection.connectorKey,
      name: connection.connectorName,
    };
  }

  private configurationOf(
    project: ProjectListing,
    type: ProjectConfigurationRecord['actorType'],
  ): ProjectConfigurationRecord | null {
    return project.configurations.find((configuration) => configuration.actorType === type) ?? null;
  }

  private toConnections(rows: ConnectionRow[]): ProjectConnections {
    const tickets = this.toConnection(rows, 'tickets');
    const ticketsRow = rows.find((row) => row.role === 'tickets');
    const documentation = this.toConnection(rows, 'documentation');
    const documentationRow = rows.find((row) => row.role === 'documentation');
    return {
      tickets: tickets && {
        ...tickets,
        projectKey: ticketsRow?.projectKey ?? null,
        label: ticketsRow?.label ?? null,
      },
      documentation: documentation && {
        ...documentation,
        adrLocation: documentationRow?.adrLocation ?? null,
        domainLocation: documentationRow?.domainLocation ?? null,
      },
      logs: this.toConnection(rows, 'logs'),
    };
  }

  private toConnection(rows: ConnectionRow[], role: ConnectorRole): ProjectConnection | null {
    const row = rows.find((candidate) => candidate.role === role);
    return (
      (row && {
        role,
        connectorId: row.connector.id,
        connectorKey: row.connector.key,
        connectorName: row.connector.name,
        tracker: storedTrackerSchema.parse(row.connector.tracker),
        builtIn: row.connector.builtIn,
        url: row.connector.url,
      }) ??
      null
    );
  }
}
