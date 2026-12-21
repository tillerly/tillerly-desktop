import { NO_OPEN_PULL_REQUESTS } from './projects.constants';
import { Injectable } from '@nestjs/common';
import { assertFound, assertNoRefusal } from '../common/assert';
import { CodeHostsService } from '../connectors/code-hosts/code-hosts.service';
import { ConnectorsService } from '../connectors/connectors.service';
import { TicketTrackersService } from '../connectors/trackers/ticket-trackers.service';
import { Transactions } from '../prisma/transactions';
import { SettingsService } from '../settings/settings.service';
import type { ProjectsSource } from '@tillerly/runner/protocol/settings/settings.types';
import { ProjectMapper } from './project.mapper';
import { ProjectRepository } from './project.repository';
import {
  ProjectNotFound,
  ScanOfAnotherFolder,
  TriageNeedsLogs,
  UnknownRepository,
  ReposRootNotSet,
} from './projects.errors';
import type {
  ProjectListing,
  ProjectRecord,
  RepositoryRule,
  ScannedProject,
} from './projects.interface';
import type {
  BranchesQuery,
  ImportableQuery,
  ImportBody,
  ProjectsSourceBody,
  UpdateProjectBody,
  BranchesView,
  ImportablePage,
  ImportResult,
  ProjectView,
  ScanResult,
} from './projects.types';
import type { ListedFolder } from '@tillerly/runner/protocol/projects/projects.types';
import type { DomainError } from '../common/domain-error';
import { ProjectRulesUtils } from './utils/project-rules.utils';
import { ScanPlanUtils } from './utils/scan-plan.utils';
import { ScheduleUtils } from '../triage-schedules/utils/schedule.utils';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { SourceAct } from './projects-internal.types';
import type { WorkspaceSettings } from '../settings/settings.types';

// The Projects page's use cases, each for one member (D48): the list, a listing of the folder saved
// (`recordScan`), the import from a code host, where the projects come from (`setSource`: the
// source and the projects in one transaction, D66), a change of a project, and its branches on its
// code host. And what other modules ask that decides something: `findRecord`, `getRecord`,
// `assertExist`, `enabledProjects`, `repositoryRules`, `sourceOf`, `ensureConfigurations`.
//
// A scan and an import read the member's source again inside the transaction that writes, so a
// change of source made while git or the code host is read never leaves projects of the other one.
@Injectable()
export class ProjectsService {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly mapper: ProjectMapper,
    private readonly settings: SettingsService,
    private readonly codeHosts: CodeHostsService,
    private readonly connectors: ConnectorsService,
    private readonly trackers: TicketTrackersService,
    private readonly schedule: ScheduleUtils,
    private readonly rules: ProjectRulesUtils,
    private readonly plan: ScanPlanUtils,
    private readonly transactions: Transactions,
  ) {}

  // How the member's projects follow a change of where they come from.
  private readonly moves: Record<ProjectsSource, (owner: OwnerRef) => Promise<void>> = {
    folder: (owner) => this.projects.moveToFolder(owner),
    code_host: (owner) => this.projects.moveToCodeHost(owner),
  };

  // The projects as a member sees them: their triage is the member's schedule (D39).
  async list(viewer: OwnerRef): Promise<ProjectView[]> {
    return (await this.projects.listings(viewer)).map((project) => this.toView(project));
  }

  async get(viewer: OwnerRef, id: string): Promise<ProjectView> {
    return this.toView(await this.getListing(viewer, id));
  }

  // A project of the member (D48): another member's is not found.
  async findRecord(owner: OwnerRef, id: string): Promise<ProjectRecord | null> {
    return this.projects.findRecord(owner, id);
  }

  async getRecord(owner: OwnerRef, id: string): Promise<ProjectRecord> {
    return assertFound(await this.projects.findRecord(owner, id), () => new ProjectNotFound(id));
  }

  // Refuses a list naming a repository that is not one of the member's projects.
  async assertExist(owner: OwnerRef, ids: readonly string[]): Promise<void> {
    assertNoRefusal(
      (await this.projects.countExisting(owner, ids)) === new Set(ids).size
        ? null
        : new UnknownRepository(),
    );
  }

  // Why the member's folder cannot be listed now: their projects come from their code host, or
  // they set no folder; none when it can be. Whether it is a folder is their Runner's to say (D85).
  async scanRefusal(owner: OwnerRef): Promise<DomainError | null> {
    const { reposRoot } = await this.settings.getWorkspace(owner);
    return (
      (await this.sourceRefusal(owner, 'scan')) ??
      (reposRoot === null ? new ReposRootNotSet() : null)
    );
  }

  // The folders of the member's projects with a clone: those a listing of their folder may find
  // missing, which their Runner tells are in that folder or not.
  async placedPathsOf(owner: OwnerRef): Promise<string[]> {
    return this.plan.placed(await this.projects.all(owner)).map((project) => project.path);
  }

  // What the member's Runner found in their folder (D45), saved as their projects (D48):
  // new ones are added (disabled), missing ones kept with their history and marked as missing — those
  // its folder holds, by the Runner's word, that it did not find. A project follows its repository's
  // clone when the folder is renamed, moved or another one (D48). A repository on no code host, or
  // another clone of a repository the member has already, is skipped (D48).
  async recordScan(
    tenant: OwnerRef,
    { root, repositories, inFolder }: ListedFolder,
  ): Promise<ScanResult> {
    const existing = await this.projects.all(tenant);
    const clones = this.plan.clonesToSave(
      repositories.map((repository) => ({
        ...repository,
        ...this.codeHosts.locate(repository.remoteUrl),
      })),
      existing,
    );
    const baseBranches = new Map(repositories.map(({ path, baseBranch }) => [path, baseBranch]));
    const scanned: ScannedProject[] = clones.map((clone) => ({
      ...clone,
      baseBranch: baseBranches.get(clone.path) ?? null,
    }));
    const foundPaths = new Set(repositories.map((repository) => repository.path));
    const looked = new Set(inFolder);
    // What is written is written in one transaction that reads the settings again, so that a member
    // who chose their code host meanwhile is not given paths, nor one who set another folder the
    // paths of the one they left.
    const result = await this.transactions.run(async () => {
      assertNoRefusal(await this.listingRefusal(tenant, root));
      const saved: boolean[] = [];
      for (const project of scanned) {
        saved.push(await this.projects.saveScanned(project, tenant));
      }
      const after = await this.projects.all(tenant);
      const missing = this.plan
        .placed(after)
        .filter((project) => looked.has(project.path) && !foundPaths.has(project.path));
      await this.projects.markMissing(
        tenant,
        missing.map((project) => project.id),
      );
      return this.plan.resultOf({
        root,
        found: repositories.length,
        saved: saved.filter(Boolean).length,
        before: existing.length,
        after: after.length,
        missing: missing.length,
      });
    });
    await this.ensureConfigurations(tenant);
    return result;
  }

  // A page of the repositories the member's code host credential reads, each with the member's
  // project of it when there is one, on the code host chosen among those they have a credential
  // on.
  async importable(
    owner: OwnerRef,
    { codeHost, query, cursor }: ImportableQuery,
  ): Promise<ImportablePage> {
    const choices = this.codeHosts.importChoices(
      this.rules.credentialedConnectors(await this.connectors.list(owner)),
    );
    const host = this.codeHosts.forImport(codeHost, choices);
    const found = await host.listRepositories(owner, { query, cursor: cursor ?? null });
    const projectIds = await this.projects.idsOfRepositories(
      owner,
      host.connectorKey,
      found.repositories.map((repository) => repository.slug),
    );
    return this.mapper.toImportablePage(found, projectIds, {
      codeHost: host.connectorKey,
      codeHosts: choices,
    });
  }

  // The branches of the member's project on its code host, read with their credential, that its base
  // branch (D120) and a ticket's existing branch at Start (D136) are chosen from, each with the open
  // pull request it is the source of. A project on no code host is not one.
  async branches(
    owner: OwnerRef,
    id: string,
    { query, cursor }: BranchesQuery,
  ): Promise<BranchesView> {
    const project = await this.getRecord(owner, id);
    const repo = assertFound(project.codeHostRepo, () => new ProjectNotFound(id));
    const host = this.codeHosts.of(project.codeHost);
    const [page, open] = await Promise.all([
      host.listBranches(owner, { repo, query, cursor: cursor ?? null }),
      // The branches without their pull requests when these cannot be read (D136): the base branch
      // is chosen from the branches alone, as before.
      host.listOpenPullRequests(owner, repo).catch(() => NO_OPEN_PULL_REQUESTS),
    ]);
    return this.mapper.toBranchesView(page, open);
  }

  // Imports repositories of the code host as the member's projects: each read from the code
  // host with the member's credential, never taken from the body; a new one disabled. Refused for a
  // member whose projects come from their folder.
  // The source is read again in the transaction that writes, so that a member who chose their
  // folder while the code host answered is not given projects with no path.
  async import(owner: OwnerRef, { codeHost, repositories }: ImportBody): Promise<ImportResult> {
    assertNoRefusal(await this.sourceRefusal(owner, 'import'));
    const host = this.codeHosts.of(codeHost);
    const found = await Promise.all(repositories.map((slug) => host.getRepository(owner, slug)));
    const added = await this.transactions.run(async () => {
      assertNoRefusal(await this.sourceRefusal(owner, 'import'));
      return this.projects.saveImported(
        owner,
        found.map((repository) => this.mapper.toImported(repository, host.connectorKey)),
      );
    });
    await this.ensureConfigurations(owner);
    return { imported: found.length, added };
  }

  // Where all of the member's projects come from, and the projects with it, in one transaction
  // (D46): to the code host, none keeps a path; to the folder, one with no path is not present
  // until the scan the dashboard runs next finds it. Choosing the source the member has changes
  // nothing.
  async setSource(owner: OwnerRef, { source }: ProjectsSourceBody): Promise<WorkspaceSettings> {
    await this.transactions.run(async () => {
      await this.settings.setProjectsSource(owner, source);
      await this.moves[source](owner);
    });
    return this.settings.getWorkspace(owner);
  }

  // Enables or disables a project, chooses its base branch (D120) and its connectors by role, sets
  // the member's triage schedule and its Follow comments, in one write. A connector must fill its role, and a triage needs logs.
  async update(viewer: OwnerRef, id: string, input: UpdateProjectBody): Promise<ProjectView> {
    const project = await this.getListing(viewer, id);
    const connectors = await this.connectors.integrated(
      viewer,
      this.mapper.connectorIdsOf(input.connectors),
    );
    const tickets = input.connectors?.tickets ?? null;
    const ticketsKey = {
      tracker: connectors.find(({ id }) => id === tickets?.connectorId)?.tracker ?? null,
      projectKey: tickets?.projectKey ?? null,
    };
    const connections = this.mapper.toConnectionWrites(
      input.connectors,
      this.trackers.projectKeyOf({
        tracker: ticketsKey.tracker,
        projectKey: ticketsKey.projectKey,
        repository: project,
      }),
    );
    assertNoRefusal(
      this.rules.changeRefusal(this.rules.factsOf({ project, input, connections, connectors })),
    );
    assertNoRefusal(this.trackers.projectKeyRefusalOf(ticketsKey));
    await this.projects.change(viewer, id, {
      enabled: input.enabled,
      chosenBaseBranch: input.chosenBaseBranch,
      connections,
      triage: this.schedule.triageChangeOf({
        current: project.triageSchedule,
        lastRunAt: project.lastTriageAt,
        asked: input.triage,
        now: new Date(),
      }),
      memberId: viewer.memberId,
      followComments: input.followComments,
      triageWithoutLogs: new TriageNeedsLogs(project.name),
    });
    return this.get(viewer, id);
  }

  // The repository rule of every enabled project: which tickets belong to it. A disabled project
  // owns none, so the Builder never offers it.
  async repositoryRules(owner: OwnerRef): Promise<RepositoryRule[]> {
    return (await this.enabledProjects(owner)).flatMap((project) => this.mapper.toRules(project));
  }

  // The member's projects the agents work on: enabled, and still in the folder.
  async enabledProjects(owner: OwnerRef): Promise<ProjectRecord[]> {
    return (await this.projects.present(owner)).filter((project) => project.enabled);
  }

  // Every project of the member has one configuration per configured actor (the resolver),
  // disabled until the user turns it on.
  async ensureConfigurations(tenant: OwnerRef): Promise<void> {
    const [projects, actors] = await Promise.all([
      this.projects.all(tenant),
      this.projects.projectActors(),
    ]);
    for (const project of projects) {
      for (const actor of actors) {
        await this.projects.ensureConfiguration(project.id, actor);
      }
    }
  }

  // Where all of the member's projects come from (D48): what their Runner checks them out from.
  async sourceOf(owner: OwnerRef): Promise<ProjectsSource> {
    return (await this.settings.getWorkspace(owner)).projectsSource;
  }

  // What the member's source of the projects refuses of a scan or an import; inside a transaction,
  // read in it.
  private async sourceRefusal(owner: OwnerRef, act: SourceAct): Promise<DomainError | null> {
    return this.rules.sourceRefusal(await this.sourceOf(owner), act);
  }

  // Why a listing of root is not saved: the member's projects come from their code host, or
  // their folder is another one now; inside a transaction, read in it.
  private async listingRefusal(owner: OwnerRef, root: string): Promise<DomainError | null> {
    const { reposRoot } = await this.settings.getWorkspace(owner);
    return (
      (await this.sourceRefusal(owner, 'scan')) ??
      (reposRoot === root ? null : new ScanOfAnotherFolder(root))
    );
  }

  private async getListing(viewer: OwnerRef, id: string): Promise<ProjectListing> {
    return assertFound(await this.projects.findListing(viewer, id), () => new ProjectNotFound(id));
  }

  private toView(project: ProjectListing): ProjectView {
    return this.mapper.toView(project, {
      ticketsSite: this.trackers.siteUrlOf(project.connectors.tickets),
      ticketUrlTemplate: this.trackers.ticketUrlTemplateOfConnection(project.connectors.tickets),
    });
  }
}
