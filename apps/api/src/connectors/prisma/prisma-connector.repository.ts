import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import { ConnectorMapper, connectorForUseSelect, connectorSelect } from '../connector.mapper';
import { ConnectorRepository } from '../connector.repository';
import { UNCHECKED } from '../connectors.constants';
import type { TrackerKind } from '../trackers/trackers.types';
import type {
  ConnectorChange,
  ConnectorDefaults,
  ConnectorForUse,
  ConnectorRecord,
  NewConnector,
  ConnectorStatus,
} from '../connectors.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// The Prisma implementation of `ConnectorRepository`: a member's connectors read for their views
// or, with their stored credential, for use (by key, by id, the sites of a tracker); the writes;
// the built-ins ensured and the retired ones removed in one statement (D167); `delete` false when
// a project's foreign key refuses it.
//
// It also reads `project_connectors` (the projects that use a connector, through its relation)
// and `projects` (a repository to test the code host's credential on, `enabledCodeHostRepo`).
@Injectable()
export class PrismaConnectorRepository extends ConnectorRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: ConnectorMapper,
    private readonly errors: PrismaErrorsUtils,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  async list({ memberId }: OwnerRef): Promise<ConnectorRecord[]> {
    const rows = await this.prisma.connector.findMany({
      where: { memberId },
      select: connectorSelect,
      orderBy: [{ builtIn: 'desc' }, { name: 'asc' }],
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  // Read in the transaction open in this call, if any: an update reads the connector it changes there.
  async findById({ memberId }: OwnerRef, id: string): Promise<ConnectorRecord | null> {
    const row = await this.transactions.client().connector.findUnique({
      where: { id, memberId },
      select: connectorSelect,
    });
    return row && this.mapper.toRecord(row);
  }

  async findMcp({ memberId }: OwnerRef): Promise<ConnectorRecord[]> {
    const rows = await this.prisma.connector.findMany({
      where: { memberId, kind: 'mcp' },
      select: connectorSelect,
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  async findForUse({ memberId }: OwnerRef, key: string): Promise<ConnectorForUse | null> {
    const row = await this.prisma.connector.findUnique({
      where: { memberId_key: { memberId, key } },
      select: connectorForUseSelect,
    });
    return row && this.mapper.toForUse(row);
  }

  // Read in the transaction open in this call, if any: a credential tested is stored after its
  // connector is read there again.
  async findForUseById({ memberId }: OwnerRef, id: string): Promise<ConnectorForUse | null> {
    const row = await this.transactions.client().connector.findUnique({
      where: { id, memberId },
      select: connectorForUseSelect,
    });
    return row && this.mapper.toForUse(row);
  }

  async findManyForUse(
    { memberId }: OwnerRef,
    keys: readonly string[],
  ): Promise<ConnectorForUse[]> {
    const rows = await this.prisma.connector.findMany({
      where: { memberId, key: { in: Array.from(keys) } },
      select: connectorForUseSelect,
    });
    return rows.map((row) => this.mapper.toForUse(row));
  }

  // The owner's two columns, never the owner spread: a member signed in carries more than its ids.
  async create(connector: NewConnector, { tenantId, memberId }: OwnerRef): Promise<string | null> {
    return this.prisma.connector
      .create({
        data: {
          key: connector.key,
          name: connector.name,
          description: connector.description,
          url: connector.url,
          authScheme: connector.authScheme,
          tracker: connector.tracker,
          tenantId,
          memberId,
          kind: this.mapper.kindOf(connector),
          authMode: 'credential',
          builtIn: false,
        },
        select: { id: true },
      })
      .then((row) => row.id)
      .catch((error: unknown) =>
        this.errors.isUniqueViolation(error) ? null : Promise.reject(error),
      );
  }

  // The connector's fields changed, its last test kept: a change of what is tested is tested again by
  // the service, which records its outcome (ConnectorRulesUtils.retestsUpdate).
  async update({ memberId }: OwnerRef, id: string, change: ConnectorChange): Promise<void> {
    await this.transactions.client().connector.update({ where: { id, memberId }, data: change });
  }

  async resetStatus({ memberId }: OwnerRef, id: string): Promise<void> {
    await this.prisma.connector.update({ where: { id, memberId }, data: UNCHECKED });
  }

  // A project that uses the connector keeps it: its foreign key refuses the delete.
  async delete({ memberId }: OwnerRef, id: string): Promise<boolean> {
    return this.prisma.connector
      .delete({ where: { id, memberId }, select: { id: true } })
      .then(() => true)
      .catch((error: unknown) =>
        this.errors.isForeignKeyViolation(error) ? false : Promise.reject(error),
      );
  }

  async findByIds({ memberId }: OwnerRef, ids: readonly string[]): Promise<ConnectorRecord[]> {
    const rows = await this.prisma.connector.findMany({
      where: { memberId, id: { in: Array.from(ids) } },
      select: connectorSelect,
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  async recordStatus(
    { memberId }: OwnerRef,
    id: string,
    { status, message }: ConnectorStatus,
    at: Date,
  ): Promise<void> {
    await this.prisma.connector.update({
      where: { id, memberId },
      data: { status, statusMessage: message, checkedAt: at },
    });
  }

  // The minimum of tools is the catalogue's, never a column.
  async ensureDefault(
    defaults: ConnectorDefaults,
    { tenantId, memberId }: OwnerRef,
  ): Promise<void> {
    await this.prisma.connector.upsert({
      where: { memberId_key: { memberId, key: defaults.key } },
      create: {
        key: defaults.key,
        name: defaults.name,
        description: defaults.description,
        kind: defaults.kind,
        authMode: defaults.authMode,
        authScheme: defaults.authScheme,
        url: defaults.url,
        harnessServerName: defaults.harnessServerName,
        tracker: defaults.tracker,
        tenantId,
        memberId,
        builtIn: true,
      },
      // The description is the code's, rewritten at every start like an actor's: the member
      // never edits a built-in one.
      update: {
        builtIn: true,
        kind: defaults.kind,
        tracker: defaults.tracker,
        description: defaults.description,
      },
    });
  }

  // One statement: what a project uses stays out of the delete, so the restricting foreign key never
  // refuses it; what stayed is read after.
  async removeRetiredDefaults({ memberId }: OwnerRef, keys: readonly string[]): Promise<string[]> {
    const retired = { memberId, builtIn: true, key: { notIn: Array.from(keys) } };
    await this.prisma.connector.deleteMany({
      where: { AND: [retired, { projects: { none: {} } }] },
    });
    const kept = await this.prisma.connector.findMany({ where: retired, select: { key: true } });
    return kept.map((row) => row.key);
  }

  async findTrackersForUse(
    { memberId }: OwnerRef,
    tracker: TrackerKind,
  ): Promise<ConnectorForUse[]> {
    const rows = await this.prisma.connector.findMany({
      where: { memberId, tracker },
      select: connectorForUseSelect,
    });
    return rows.map((row) => this.mapper.toForUse(row));
  }

  async enabledCodeHostRepo({ memberId }: OwnerRef, codeHost: string): Promise<string | null> {
    const project = await this.prisma.project.findFirst({
      where: { memberId, enabled: true, codeHost, codeHostRepo: { not: null } },
      select: { codeHostRepo: true },
    });
    return project?.codeHostRepo ?? null;
  }
}
