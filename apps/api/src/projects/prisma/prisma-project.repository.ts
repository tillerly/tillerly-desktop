import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import { assertNoRefusal } from '../../common/assert';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import {
  ProjectMapper,
  projectActorSelect,
  projectListingSelectOf,
  projectOfRepositorySelect,
  projectSelect,
} from '../project.mapper';
import { ProjectRepository } from '../project.repository';
import { CONFIGURED_ACTOR_TYPES, FOLLOW_COMMENTS_ACTOR, TRIAGE_ACTOR } from '../projects.constants';
import type {
  ImportedProject,
  ProjectActor,
  ProjectListing,
  ProjectRecord,
  ScannedProject,
} from '../projects.interface';
import type { MemberFigure, OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import { SHOWN_PROJECT } from './prisma-project.queries';
import type { ProjectChange } from '../projects-internal.interface';

// The member's projects in PostgreSQL: `projects`, their `project_connectors` and
// `projects_configurations`, and the member's `triage_schedules` row a change of a project sets
// (the rest of that table is the triage schedules' own). A listing reads the member's schedule and
// the project's last triage with it; every read is of one member's projects (D48).
//
// A scan's project follows its repository (`saveScanned`: by `(member_id, code_host,
// code_host_repo)`, else by `(member_id, path)`); an import upserts by the repository. `change` is
// one transaction — the project, its connectors, the member's schedule, Follow comments — that
// counts the triages on without logs before it commits. `all`, `shown`, `markMissing`,
// `saveScanned`, `saveImported` and the moves join the transaction open in the call.
@Injectable()
export class PrismaProjectRepository extends ProjectRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: ProjectMapper,
    private readonly errors: PrismaErrorsUtils,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  async listings({ memberId }: OwnerRef): Promise<ProjectListing[]> {
    const rows = await this.prisma.project.findMany({
      where: { memberId, ...SHOWN_PROJECT },
      select: projectListingSelectOf(memberId),
      orderBy: [{ enabled: 'desc' }, { name: 'asc' }],
    });
    const lastTriages = await this.lastTriages(rows.map((row) => row.id));
    return rows.map((row) => this.mapper.toListing(row, lastTriages.get(row.id) ?? null));
  }

  async findListing({ memberId }: OwnerRef, id: string): Promise<ProjectListing | null> {
    const row = await this.prisma.project.findFirst({
      where: { id, memberId, ...SHOWN_PROJECT },
      select: projectListingSelectOf(memberId),
    });
    const lastTriages = await this.lastTriages([id]);
    return row && this.mapper.toListing(row, lastTriages.get(id) ?? null);
  }

  async findRecord({ memberId }: OwnerRef, id: string): Promise<ProjectRecord | null> {
    const row = await this.prisma.project.findFirst({
      where: { id, memberId, ...SHOWN_PROJECT },
      select: projectSelect,
    });
    return row && this.mapper.toRecord(row);
  }

  async all({ memberId }: OwnerRef): Promise<ProjectRecord[]> {
    const rows = await this.transactions.client().project.findMany({
      where: { memberId },
      select: projectSelect,
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  async shown({ memberId }: OwnerRef): Promise<ProjectRecord[]> {
    const rows = await this.transactions.client().project.findMany({
      where: { memberId, ...SHOWN_PROJECT },
      select: projectSelect,
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  async shownOfMembers(
    { tenantId }: TenantRef,
    memberIds: readonly string[],
  ): Promise<ProjectRecord[]> {
    const rows = await this.prisma.project.findMany({
      where: { tenantId, memberId: { in: [...memberIds] }, ...SHOWN_PROJECT },
      select: projectSelect,
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  async present({ memberId }: OwnerRef): Promise<ProjectRecord[]> {
    const rows = await this.prisma.project.findMany({
      where: { memberId, present: true, ...SHOWN_PROJECT },
      select: projectSelect,
      orderBy: { name: 'asc' },
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  async countExisting({ memberId }: OwnerRef, ids: readonly string[]): Promise<number> {
    return this.prisma.project.count({
      where: { memberId, id: { in: [...ids] }, ...SHOWN_PROJECT },
    });
  }

  async countEnabled({ memberId }: OwnerRef): Promise<number> {
    return this.prisma.project.count({ where: { memberId, enabled: true, ...SHOWN_PROJECT } });
  }

  async countEnabledOfMembers({ tenantId }: TenantRef): Promise<MemberFigure[]> {
    const groups = await this.prisma.project.groupBy({
      by: ['memberId'],
      where: { AND: [{ tenantId, enabled: true }, SHOWN_PROJECT] },
      _count: true,
    });
    return groups.map((group) => ({ memberId: group.memberId, value: group._count }));
  }

  // The member's project of the repository follows its clone: renamed, moved, or in another folder
  // (D48). Else the project at its path takes it, its remote now naming this repository; else it is a
  // new project, disabled until the member turns it on. False when another project of the member
  // holds the path.
  async saveScanned(repository: ScannedProject, owner: OwnerRef): Promise<boolean> {
    const fields = {
      name: repository.name,
      path: repository.path,
      remoteUrl: repository.remoteUrl,
      codeHost: repository.codeHost,
      codeHostRepo: repository.codeHostRepo,
      // A remote that names no branch keeps the one read before.
      baseBranch: repository.baseBranch ?? undefined,
      present: true,
    };
    return this.transactions
      .run(async () => {
        const tx = this.transactions.client();
        const moved = await tx.project.updateMany({
          where: {
            memberId: owner.memberId,
            codeHost: repository.codeHost,
            codeHostRepo: repository.codeHostRepo,
          },
          data: fields,
        });
        return moved.count > 0 || this.saveAtPath(tx, repository, owner, fields);
      })
      .catch((error: unknown) =>
        this.errors.isUniqueViolation(error) ? false : Promise.reject(error),
      );
  }

  async markMissing({ memberId }: OwnerRef, ids: readonly string[]): Promise<void> {
    await this.transactions.client().project.updateMany({
      where: { memberId, id: { in: [...ids] } },
      data: { present: false },
    });
  }

  async idsOfRepositories(
    { memberId }: OwnerRef,
    codeHost: string,
    slugs: readonly string[],
  ): Promise<ReadonlyMap<string, string>> {
    const rows = await this.prisma.project.findMany({
      where: { memberId, codeHost, codeHostRepo: { in: [...slugs] } },
      select: projectOfRepositorySelect,
    });
    return this.mapper.toIdsByRepository(rows);
  }

  // One upsert per repository on (member_id, code_host, code_host_repo), in one transaction — the one open in
  // the call, else its own: the unique index keeps one project per repository, whoever imports at
  // once. A repository the code host names no main branch of keeps the base branch read before.
  async saveImported(
    { tenantId, memberId }: OwnerRef,
    repositories: readonly ImportedProject[],
  ): Promise<number> {
    return this.transactions.run(async () => {
      const tx = this.transactions.client();
      const before = await tx.project.count({ where: { memberId } });
      for (const repository of repositories) {
        await tx.project.upsert({
          where: {
            memberId_codeHost_codeHostRepo: {
              memberId,
              codeHost: repository.codeHost,
              codeHostRepo: repository.codeHostRepo,
            },
          },
          create: { ...repository, tenantId, memberId, path: null, present: true },
          update: { ...repository, baseBranch: repository.baseBranch ?? undefined, present: true },
        });
      }
      return (await tx.project.count({ where: { memberId } })) - before;
    });
  }

  async moveToCodeHost({ memberId }: OwnerRef): Promise<void> {
    await this.transactions.client().project.updateMany({
      where: { memberId },
      data: { path: null, present: true },
    });
  }

  async moveToFolder({ memberId }: OwnerRef): Promise<void> {
    await this.transactions.client().project.updateMany({
      where: { memberId, path: null },
      data: { present: false },
    });
  }

  // The project's own update comes first, of its member: another's id fails the whole transaction
  // before a child row is written.
  async change(
    { memberId: owner }: OwnerRef,
    id: string,
    {
      enabled,
      chosenBaseBranch,
      connections,
      triage,
      memberId,
      followComments,
      triageWithoutLogs,
    }: ProjectChange,
  ): Promise<void> {
    await this.transactions.run(async () => {
      const tx = this.transactions.client();
      await tx.project.update({
        where: { id, memberId: owner },
        data: { enabled, chosenBaseBranch },
      });
      for (const { role, connectorId, ...fields } of connections.flatMap((write) =>
        write.connectorId === null ? [] : [{ ...write, connectorId: write.connectorId }],
      )) {
        await tx.projectConnector.upsert({
          where: { projectId_role: { projectId: id, role } },
          create: { projectId: id, role, connectorId, ...fields },
          update: { connectorId, ...fields },
        });
      }
      await tx.projectConnector.deleteMany({
        where: {
          projectId: id,
          role: {
            in: connections.filter((write) => write.connectorId === null).map(({ role }) => role),
          },
        },
      });
      // The member's triage schedule is written here, with the project's change, so that the count
      // below reads it in the same transaction (Against the standards: triage_schedules has two
      // writers).
      for (const schedule of triage ? [triage] : []) {
        await tx.triageSchedule.upsert({
          where: { projectId_memberId: { projectId: id, memberId } },
          create: { projectId: id, memberId, ...schedule },
          update: schedule,
        });
      }
      await tx.projectConfiguration.updateMany({
        where: { projectId: id, actor: { type: FOLLOW_COMMENTS_ACTOR } },
        data: { followComments },
      });
      // Every statement that can leave a triage on without logs is in this transaction: a member's
      // schedule turned on, the project's Logs removed while anyone's schedule is on.
      const triageWithoutLogsCount = await tx.triageSchedule.count({
        where: {
          projectId: id,
          enabled: true,
          project: { connectors: { none: { role: 'logs' } } },
        },
      });
      assertNoRefusal(triageWithoutLogsCount > 0 ? triageWithoutLogs : null);
    });
  }

  async projectActors(): Promise<ProjectActor[]> {
    const rows = await this.prisma.actor.findMany({
      where: { type: { in: [...CONFIGURED_ACTOR_TYPES] } },
      select: projectActorSelect,
    });
    return rows.map((row) => this.mapper.toProjectActor(row));
  }

  async ensureConfiguration(projectId: string, actor: ProjectActor): Promise<void> {
    await this.prisma.projectConfiguration.upsert({
      where: { projectId_actorId: { projectId, actorId: actor.id } },
      create: { projectId, actorId: actor.id },
      update: {},
    });
  }

  private async saveAtPath(
    tx: Prisma.TransactionClient,
    repository: ScannedProject,
    { tenantId, memberId }: OwnerRef,
    fields: Prisma.ProjectUpdateManyMutationInput,
  ): Promise<true> {
    await tx.project.upsert({
      where: { memberId_path: { memberId, path: repository.path } },
      create: { ...repository, tenantId, memberId, present: true },
      update: fields,
    });
    return true;
  }

  // When each project's last triage ended, whoever ran it.
  private async lastTriages(projectIds: readonly string[]): Promise<Map<string, Date>> {
    const rows = await this.prisma.run.groupBy({
      by: ['projectId'],
      where: {
        projectId: { in: [...projectIds] },
        actor: { type: TRIAGE_ACTOR },
        finishedAt: { not: null },
      },
      _max: { finishedAt: true },
    });
    return this.mapper.toLastTriages(rows);
  }
}
