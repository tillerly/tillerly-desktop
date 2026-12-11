import { HOUR_MS, DAY_MS } from '@tillerly/contracts/common/common.constants';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import type {
  BranchesView,
  ImportablePage,
  ProjectConnectionView,
  ProjectView,
  ScanView,
  TicketsConnectionView,
} from '@tillerly/contracts/projects/projects.types';
import type { RunnerAnswer } from '@tillerly/contracts/runners/runners.types';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import type { AcmeWorld } from '../world/acme-world';
import { ACME_TRACKER_PROJECT } from '../world/world.constants';
import type { TenantSeed } from '../world/world.interface';
import { ACME_JIRA } from '../connectors/connectors.constants';
import {
  ACME_IMPORTABLE,
  ACME_PROJECTS,
  ACME_TICKETS_LABEL,
  EXAMPLE_BRANCHES,
  EXAMPLE_CODE_HOST,
  EXAMPLE_REPOS_ROOT,
  EXAMPLE_TRIAGE_WINDOW_HOURS,
  MAIN_BRANCH,
  TICKET_PAGE,
} from './projects.constants';
import type {
  AddedProject,
  ExampleProject,
  ProjectsState,
  TicketsSite,
} from './projects.interface';

// The views of the projects, every field written: the example's, one an import or a scan adds, and
// the pages the import and the base branch are chosen from.
export class ProjectsBuilders {
  // The example by the kind of the tenant: Acme's two projects; a person's own tenant has none yet.
  private readonly examples: Record<TenantKind, (seed: TenantSeed) => ProjectsState> = {
    organization: (seed) => ({
      projects: ACME_PROJECTS.map((project) => this.exampleProject(seed, project)),
      scan: this.noScan(),
    }),
    personal: () => ({ projects: [], scan: this.noScan() }),
  };

  constructor(private readonly world: AcmeWorld) {}

  stateOf(seed: TenantSeed): ProjectsState {
    return this.examples[seed.tenant.kind](seed);
  }

  // A project an import or a scan adds: enabled, no connector, no triage.
  added(project: AddedProject): ProjectView {
    return {
      id: project.id,
      name: project.name,
      path: project.path,
      remoteUrl: project.remoteUrl,
      codeHostRepo: project.repository,
      baseBranch: project.baseBranch,
      detectedBaseBranch: project.baseBranch,
      chosenBaseBranch: null,
      enabled: true,
      present: true,
      connectors: { tickets: null, documentation: null, logs: null },
      triage: {
        everyHours: null,
        maxWindowHours: EXAMPLE_TRIAGE_WINDOW_HOURS,
        nextRunAt: null,
        lastRunAt: null,
        active: null,
      },
      followComments: true,
      openTickets: 0,
      openHumanActions: 0,
    };
  }

  // The Tickets of a project on a tracker's site (a connector of the tenant's): its tickets linked
  // on the site by their key.
  tickets(site: TicketsSite): TicketsConnectionView {
    return {
      connectorId: site.id,
      connectorKey: site.key,
      name: site.name,
      tracker: site.tracker,
      siteUrl: site.siteUrl,
      ticketUrlTemplate:
        site.siteUrl === null
          ? null
          : { template: `${site.siteUrl}${TICKET_PAGE}`, keyPattern: null },
      projectKey: site.projectKey,
      label: site.label,
    };
  }

  // A connection of a project to a connector in another role.
  connection(connector: ConnectorView): ProjectConnectionView {
    return { connectorId: connector.id, connectorKey: connector.key, name: connector.name };
  }

  // GET /api/tenants/:tenantId/projects/import: the code host's repositories whose slug holds the
  // query, each named the tenant's project it is already.
  importable(projects: readonly ProjectView[], query: string): ImportablePage {
    return {
      codeHost: EXAMPLE_CODE_HOST.key,
      codeHosts: [{ key: EXAMPLE_CODE_HOST.key, name: EXAMPLE_CODE_HOST.name }],
      repositories: ACME_IMPORTABLE.filter((repository) => repository.slug.includes(query)).map(
        (repository) => ({
          slug: repository.slug,
          name: this.nameOf(repository.slug),
          mainBranch: MAIN_BRANCH,
          updatedOn: this.world.isoAgo(repository.daysAgo * DAY_MS),
          projectId:
            projects.find((project) => project.codeHostRepo === repository.slug)?.id ?? null,
        }),
      ),
      nextCursor: null,
    };
  }

  // GET /api/tenants/:tenantId/projects/:id/branches: the example's branches whose name holds the
  // query, one page.
  branches(query: string): BranchesView {
    return {
      branches: EXAMPLE_BRANCHES.filter((branch) => branch.name.includes(query)).map((branch) => ({
        name: branch.name,
        committedOn: this.world.isoAgo(branch.hoursAgo * HOUR_MS),
        pullRequestId: branch.pullRequestId,
      })),
      nextCursor: null,
    };
  }

  // The last part of a slug: a project's name.
  nameOf(slug: string): string {
    return slug.split('/').at(-1) ?? slug;
  }

  noScan(): ScanView {
    return { result: null, failure: null, answer: 'none', answeredAt: null };
  }

  // The listing of the folder with the Runner's answer awaited, or not: the listing kept.
  scanAnswering(scan: ScanView, answer: RunnerAnswer): ScanView {
    return { result: scan.result, failure: scan.failure, answer, answeredAt: scan.answeredAt };
  }

  private exampleProject(seed: TenantSeed, project: ExampleProject): ProjectView {
    const added = this.added({
      id: project.id,
      name: project.name,
      repository: project.repository,
      path: `${EXAMPLE_REPOS_ROOT}/${project.name}`,
      remoteUrl: `git@github.com:${project.repository}.git`,
      baseBranch: MAIN_BRANCH,
    });
    return {
      id: added.id,
      name: added.name,
      path: added.path,
      remoteUrl: added.remoteUrl,
      codeHostRepo: added.codeHostRepo,
      baseBranch: added.baseBranch,
      detectedBaseBranch: added.detectedBaseBranch,
      chosenBaseBranch: added.chosenBaseBranch,
      enabled: project.enabled,
      present: added.present,
      connectors: {
        tickets: this.tickets({
          id: ACME_JIRA.id,
          key: ACME_JIRA.key,
          name: ACME_JIRA.name,
          tracker: ACME_JIRA.tracker,
          siteUrl: ACME_JIRA.url,
          projectKey: ACME_TRACKER_PROJECT,
          label: ACME_TICKETS_LABEL,
        }),
        documentation: null,
        logs: null,
      },
      triage: {
        everyHours: project.triageEveryHours,
        maxWindowHours: EXAMPLE_TRIAGE_WINDOW_HOURS,
        nextRunAt:
          project.triageEveryHours === null
            ? null
            : new Date(seed.startedAt.getTime() + HOUR_MS).toISOString(),
        lastRunAt:
          project.lastTriageHoursAgo === null
            ? null
            : this.world.isoAgo(project.lastTriageHoursAgo * HOUR_MS),
        active: null,
      },
      followComments: added.followComments,
      openTickets: project.openTickets,
      openHumanActions: project.openHumanActions,
    };
  }
}
