import { Injectable } from '@nestjs/common';
import { JsonUtils } from '../common/utils/json.utils';
import { credentialSelect, CredentialMapper } from '../credentials/credential.mapper';
import type { Prisma } from '../generated/prisma/client';
import { DEFAULT_AUTH_MODE } from './harnesses.constants';
import { harnessServersSchema } from '@tillerly/runner/protocol/harnesses/harnesses.validators';
import type { HarnessServer } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type {
  ConfiguredBinary,
  HarnessConfigurationChange,
  HarnessConfigurationRecord,
  HarnessMachineRecord,
  HarnessRecord,
  HarnessRef,
  HarnessViewFacts,
  HarnessReportInput,
  MachineHarnessChange,
  MemberHarnessChange,
  ModelRecord,
} from './harnesses.interface';
import type {
  HarnessBinaryRow,
  HarnessConfigurationRow,
  HarnessMachineRow,
  HarnessRefRow,
  HarnessRow,
  ModelRefRow,
  UserHarnessRow,
} from './prisma/prisma-harness.types';
import { HarnessCatalogueUtils } from './utils/harness-catalogue.utils';
import { HarnessLoginUtils } from './utils/harness-login.utils';
import type { HarnessView, ModelView } from './harnesses.types';

// The harnesses' rows read and written (D44, D179): the selects of a harness as a member reads it —
// their choice in their tenant, their person's machine part, their API key — and as their Runner
// checks it, the view the Harness page reads built from them, a Runner's report as the person's row
// keeps it, and what a change writes on the member's choice and on the machine part.
//
// What a member chose of a harness in their tenant (D44, D179): the one selected, its login, the default
// model.
export const harnessConfigurationSelect = {
  selected: true,
  authMode: true,
  defaultModelId: true,
  defaultModel: { select: { key: true } },
} satisfies Prisma.HarnessConfigurationSelect;

// What is the person's machine's of a harness (D179): its CLI, and what their Runner last reported.
export const userHarnessSelect = {
  binaryPath: true,
  resolvedBinaryPath: true,
  status: true,
  statusMessage: true,
  version: true,
  checkedAt: true,
  checkedOn: true,
  servers: { select: { name: true, status: true }, orderBy: { position: 'asc' } },
  askedAt: true,
  answeredAskAt: true,
  reportedAt: true,
} satisfies Prisma.UserHarnessSelect;

// The parts of a harness one member reads: their configuration in their tenant, their person's machine
// part of it (the person whose member it is, in the same statement: D179), their choice of each model.
const configurationsOf = (memberId: string) =>
  ({
    where: { memberId },
    take: 1,
    select: harnessConfigurationSelect,
  }) satisfies Prisma.Harness$configurationsArgs;

const machinesOf = (memberId: string) =>
  ({
    where: { user: { memberships: { some: { id: memberId } } } },
    take: 1,
    select: userHarnessSelect,
  }) satisfies Prisma.Harness$machinesArgs;

const modelsOf = (memberId: string) =>
  ({
    select: {
      id: true,
      key: true,
      name: true,
      members: { where: { memberId }, take: 1, select: { enabled: true } },
    },
    // The order the catalogue created them in: the start creates them within one millisecond, so the
    // id, which grows with each creation, decides between them.
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  }) satisfies Prisma.Harness$modelsArgs;

// A harness of the catalogue with one member's configuration, their person's machine part and their
// choice of each model, no key: what reads the CLI.
export const harnessMachineSelectOf = (memberId: string) =>
  ({
    id: true,
    key: true,
    name: true,
    description: true,
    available: true,
    configurations: configurationsOf(memberId),
    machines: machinesOf(memberId),
    models: modelsOf(memberId),
  }) satisfies Prisma.HarnessSelect;

// A harness as a member reads it: the same, and their own API key of it, when they stored one (D30).
export const harnessSelectOf = (memberId: string) =>
  ({
    id: true,
    key: true,
    name: true,
    description: true,
    available: true,
    configurations: configurationsOf(memberId),
    machines: machinesOf(memberId),
    models: modelsOf(memberId),
    credentials: { where: { memberId }, take: 1, select: credentialSelect },
  }) satisfies Prisma.HarnessSelect;

// What a person's Runner needs of a harness: the path of its CLI they set, and the login of each
// of their members, which the check is asked with — nobody's key.
export const harnessBinarySelectOf = (userId: string, memberIds: readonly string[]) =>
  ({
    key: true,
    machines: { where: { userId }, take: 1, select: { binaryPath: true } },
    configurations: {
      where: { memberId: { in: Array.from(memberIds) } },
      select: { authMode: true },
    },
  }) satisfies Prisma.HarnessSelect;

export const harnessRefSelect = { id: true, key: true } satisfies Prisma.HarnessSelect;

// A person whose Runner reported nothing of a harness, and set no path: the CLI detected, not checked
// yet (D179).
const NOT_REPORTED: UserHarnessRow = {
  binaryPath: null,
  resolvedBinaryPath: null,
  status: 'unknown',
  statusMessage: null,
  version: null,
  checkedAt: null,
  checkedOn: null,
  servers: [],
  askedAt: null,
  answeredAskAt: null,
  reportedAt: null,
};

export const modelRefSelect = { id: true, harnessId: true } satisfies Prisma.ModelSelect;

@Injectable()
export class HarnessMapper {
  constructor(
    private readonly credentials: CredentialMapper,
    private readonly json: JsonUtils,
    private readonly catalogue: HarnessCatalogueUtils,
    private readonly logins: HarnessLoginUtils,
  ) {}

  toRecord(row: HarnessRow): HarnessRecord {
    const machine = this.toMachineRecord(row);
    return {
      id: machine.id,
      key: machine.key,
      name: machine.name,
      description: machine.description,
      available: machine.available,
      selected: machine.selected,
      configuration: machine.configuration,
      models: machine.models,
      credential:
        row.credentials.map((credential) => this.credentials.toRecord(credential))[0] ?? null,
    };
  }

  // A member who chose nothing of a model has it enabled; one who set nothing of the harness has
  // its defaults, and a person whose Runner reported nothing of it has it not checked yet.
  toMachineRecord(row: HarnessMachineRow): HarnessMachineRecord {
    const views: ModelView[] = row.models.map((model) => ({
      id: model.id,
      key: model.key,
      name: model.name,
      enabled: model.members[0]?.enabled ?? true,
    }));
    const configuration = row.configurations[0] ?? null;
    return {
      id: row.id,
      key: row.key,
      name: row.name,
      description: row.description,
      available: row.available,
      selected: configuration?.selected ?? false,
      configuration: this.toConfiguration(row.key, views, configuration, row.machines[0] ?? null),
      models: views,
    };
  }

  toRef(row: HarnessRefRow): HarnessRef {
    return { id: row.id, key: row.key };
  }

  toModel(row: ModelRefRow): ModelRecord {
    return { id: row.id, harnessId: row.harnessId };
  }

  // available: the harness is offered, and the API has a descriptor of it; health: whether the
  // member's sessions can start on it, from their Runner's last report and their API key; answer:
  // whether their Runner answered the last check it was asked; guidance: its plug-in's names.
  toView(
    harness: HarnessRecord,
    { available, guidance, credential, health, answer }: HarnessViewFacts,
  ): HarnessView {
    const configuration = harness.configuration;
    return {
      id: harness.id,
      key: harness.key,
      name: harness.name,
      description: harness.description,
      available,
      selected: harness.selected,
      configuration: {
        binaryPath: configuration.binaryPath,
        resolvedBinaryPath: configuration.resolvedBinaryPath,
        authMode: configuration.authMode,
        defaultModelId: configuration.defaultModelId,
        status: health.status,
        statusMessage: health.message,
        version: configuration.version,
        checkedAt: configuration.checkedAt?.toISOString() ?? null,
        checkedOn: configuration.checkedOn,
        answer,
      },
      models: harness.models,
      credential,
      guidance,
    };
  }

  // Where the person said the CLI of a harness is (null: the Runner detects it), and the login its check
  // is asked with: the account when a member of theirs logs in by it, or set nothing.
  toConfiguredBinary(row: HarnessBinaryRow, members: number): ConfiguredBinary {
    return {
      key: row.key,
      binaryPath: row.machines[0]?.binaryPath ?? null,
      authMode: this.logins.checkedWith({
        logins: row.configurations.map((configuration) => configuration.authMode),
        members,
      }),
    };
  }

  // A Runner's report, as the person's row keeps it: its servers in their order in place of those
  // reported before, which are kept when it could not list them, and the ask it answered kept when it
  // answers none (null).
  toReportData({
    report,
    askedAt,
    machine,
    reportedAt,
  }: HarnessReportInput): Prisma.UserHarnessUpdateInput {
    return {
      status: report.ok ? 'ok' : 'error',
      statusMessage: report.message,
      version: report.version,
      resolvedBinaryPath: report.binaryPath,
      checkedAt: this.checkedAtOf(report.checkedAt, reportedAt),
      checkedOn: machine,
      servers: report.servers === null ? undefined : this.toServersWrite(report.servers),
      answeredAskAt: askedAt ?? undefined,
      reportedAt,
    };
  }

  private toServersWrite(
    servers: readonly HarnessServer[],
  ): Prisma.HarnessReportServerUpdateManyWithoutUserHarnessNestedInput {
    return {
      deleteMany: {},
      create: servers.map(({ name, status }, position) => ({ position, name, status })),
    };
  }

  // When the Runner checked, by its clock, never after the report arrived: a Runner whose clock runs
  // ahead would otherwise date a report no later one could replace.
  checkedAtOf(checkedAt: string, reportedAt: Date): Date {
    return new Date(Math.min(Date.parse(checkedAt), reportedAt.getTime()));
  }

  // What a change writes on the member's configuration in their tenant: its login and default model.
  toMemberChoiceData(change: HarnessConfigurationChange): MemberHarnessChange {
    return { authMode: change.authMode, defaultModelId: change.defaultModelId };
  }

  // What a change writes on the person's machine part (D179): the CLI's path — empty means "detect it".
  toMachineData(change: HarnessConfigurationChange): MachineHarnessChange {
    return {
      binaryPath: change.binaryPath === undefined ? undefined : change.binaryPath || null,
    };
  }

  // The member's default model, else the catalogue's (its plug-in's defaultModelKey): one whose model
  // left the catalogue falls back to it too; their login the account when they set nothing. What the
  // person's Runner reported, from their machine part: not checked yet when it reported nothing.
  private toConfiguration(
    harnessKey: string,
    models: readonly ModelView[],
    row: HarnessConfigurationRow | null,
    machineRow: UserHarnessRow | null,
  ): HarnessConfigurationRecord {
    const defaultModel =
      models.find((model) => model.key === row?.defaultModel?.key) ??
      models.find((model) => model.key === this.catalogue.defaultModelKeyOf(harnessKey));
    const machine = machineRow ?? NOT_REPORTED;
    return {
      binaryPath: machine.binaryPath,
      resolvedBinaryPath: machine.resolvedBinaryPath,
      authMode: row?.authMode ?? DEFAULT_AUTH_MODE,
      defaultModelId: defaultModel?.id ?? null,
      defaultModelKey: defaultModel?.key ?? null,
      status: machine.status,
      statusMessage: machine.statusMessage,
      version: machine.version,
      checkedAt: machine.checkedAt,
      checkedOn: machine.checkedOn,
      askedAt: machine.askedAt,
      answeredAskAt: machine.answeredAskAt,
      reportedAt: machine.reportedAt,
      servers: this.json.parseValue({
        value: machine.servers,
        schema: harnessServersSchema,
        fallback: [],
      }),
    };
  }
}
