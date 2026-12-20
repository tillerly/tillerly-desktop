import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import {
  HarnessMapper,
  harnessBinarySelectOf,
  harnessMachineSelectOf,
  harnessRefSelect,
  harnessSelectOf,
  modelRefSelect,
} from '../harness.mapper';
import { HarnessRepository } from '../harness.repository';
import type {
  ConfiguredBinary,
  HarnessReportInput,
  HarnessConfigurationChange,
  HarnessDefaults,
  HarnessMachineRecord,
  HarnessRecord,
  HarnessRef,
  ModelChange,
  ModelDefaults,
  ModelRecord,
} from '../harnesses.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// The Prisma implementation of `HarnessRepository`: the catalogue ensured at the start, each
// member's selection, configurations and model choices, the CLI paths and logins of the members of
// one person's Runner, a Runner's report recorded over an older one only (`recordReport`, an older
// one's `P2025` read as not recorded), and the asks (`recordAsk`).
@Injectable()
export class PrismaHarnessRepository extends HarnessRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: HarnessMapper,
    private readonly transactions: PrismaTransactions,
    private readonly errors: PrismaErrorsUtils,
  ) {
    super();
  }

  async list({ memberId }: OwnerRef): Promise<HarnessRecord[]> {
    const rows = await this.prisma.harness.findMany({
      select: harnessSelectOf(memberId),
      orderBy: [{ available: 'desc' }, { name: 'asc' }],
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  async refs(): Promise<HarnessRef[]> {
    const rows = await this.prisma.harness.findMany({ select: harnessRefSelect });
    return rows.map((row) => this.mapper.toRef(row));
  }

  async binaries(userId: string, owners: readonly OwnerRef[]): Promise<ConfiguredBinary[]> {
    const rows = await this.prisma.harness.findMany({
      select: harnessBinarySelectOf(
        userId,
        owners.map((owner) => owner.memberId),
      ),
    });
    return rows.map((row) => this.mapper.toConfiguredBinary(row, owners.length));
  }

  async findById(id: string, { memberId }: OwnerRef): Promise<HarnessRecord | null> {
    const row = await this.prisma.harness.findUnique({
      where: { id },
      select: harnessSelectOf(memberId),
    });
    return row && this.mapper.toRecord(row);
  }

  async findByKey(key: string, { memberId }: OwnerRef): Promise<HarnessRecord | null> {
    const row = await this.prisma.harness.findUnique({
      where: { key },
      select: harnessSelectOf(memberId),
    });
    return row && this.mapper.toRecord(row);
  }

  async findSelected({ memberId }: OwnerRef): Promise<HarnessRecord | null> {
    const row = await this.prisma.harness.findFirst({
      where: { configurations: { some: { memberId, selected: true } } },
      select: harnessSelectOf(memberId),
    });
    return row && this.mapper.toRecord(row);
  }

  async findMachine(id: string, { memberId }: OwnerRef): Promise<HarnessMachineRecord | null> {
    const row = await this.prisma.harness.findUnique({
      where: { id },
      select: harnessMachineSelectOf(memberId),
    });
    return row && this.mapper.toMachineRecord(row);
  }

  async select(id: string, { memberId }: OwnerRef): Promise<void> {
    await this.transactions.run(async () => {
      const tx = this.transactions.client();
      await tx.harnessConfiguration.updateMany({
        where: { memberId, selected: true },
        data: { selected: false },
      });
      await tx.harnessConfiguration.upsert({
        where: { harnessId_memberId: { harnessId: id, memberId } },
        create: { harnessId: id, memberId, selected: true },
        update: { selected: true },
      });
    });
  }

  // One transaction: the member's choices, then their person's CLI path.
  async changeConfiguration(
    harnessId: string,
    { memberId }: OwnerRef,
    userId: string,
    change: HarnessConfigurationChange,
  ): Promise<void> {
    const choices = this.mapper.toMemberChoiceData(change);
    const machine = this.mapper.toMachineData(change);
    await this.transactions.run(async () => {
      const tx = this.transactions.client();
      await tx.harnessConfiguration.upsert({
        where: { harnessId_memberId: { harnessId, memberId } },
        create: {
          harnessId,
          memberId,
          authMode: choices.authMode,
          defaultModelId: choices.defaultModelId,
        },
        update: { authMode: choices.authMode, defaultModelId: choices.defaultModelId },
      });
      await tx.userHarness.upsert({
        where: { harnessId_userId: { harnessId, userId } },
        create: { harnessId, userId, binaryPath: machine.binaryPath },
        update: { binaryPath: machine.binaryPath },
      });
    });
  }

  // One transaction: the person's row, then the report over an older one only: none, one this machine
  // checked earlier, or another machine's — two machines' clocks are never compared, so that one
  // whose clock runs behind is heard from its first report.
  async recordReport(harnessId: string, userId: string, input: HarnessReportInput): Promise<void> {
    const data = this.mapper.toReportData(input);
    const checkedAt = this.mapper.checkedAtOf(input.report.checkedAt, input.reportedAt);
    await this.transactions.run(async () => {
      const tx = this.transactions.client();
      await tx.userHarness.upsert({
        where: { harnessId_userId: { harnessId, userId } },
        create: { harnessId, userId },
        update: {},
      });
      // A report older than the one recorded changes nothing: its update finds no row (P2025), a part
      // of the transaction, which goes on.
      await this.transactions
        .run(() =>
          this.transactions.client().userHarness.update({
            where: {
              harnessId_userId: { harnessId, userId },
              OR: [
                { checkedAt: null },
                { checkedAt: { lt: checkedAt } },
                { checkedOn: null },
                { checkedOn: { not: input.machine } },
              ],
            },
            data,
            select: { id: true },
          }),
        )
        .catch((error: unknown) =>
          this.errors.isRecordNotFound(error) ? null : Promise.reject(error),
        );
    });
  }

  async recordAsk(harnessId: string, userId: string, askedAt: Date | null): Promise<void> {
    await this.prisma.userHarness.upsert({
      where: { harnessId_userId: { harnessId, userId } },
      create: { harnessId, userId, askedAt },
      update: { askedAt },
    });
  }

  async findModel(id: string): Promise<ModelRecord | null> {
    const row = await this.prisma.model.findUnique({ where: { id }, select: modelRefSelect });
    return row && this.mapper.toModel(row);
  }

  // A model the member never chose is enabled: their first choice writes their row.
  async changeModel(modelId: string, { memberId }: OwnerRef, change: ModelChange): Promise<void> {
    await this.prisma.modelMember.upsert({
      where: { modelId_memberId: { modelId, memberId } },
      create: { modelId, memberId, enabled: change.enabled },
      update: { enabled: change.enabled },
    });
  }

  // Its name and description are the code's, written again at every start like a built-in
  // connector's: nobody edits them, and a database made before a change of them says it after.
  async ensureHarness(defaults: HarnessDefaults): Promise<string> {
    const row = await this.prisma.harness.upsert({
      where: { key: defaults.key },
      create: {
        key: defaults.key,
        name: defaults.name,
        description: defaults.description,
        available: defaults.available,
      },
      update: {
        name: defaults.name,
        description: defaults.description,
        available: defaults.available,
      },
      select: { id: true },
    });
    return row.id;
  }

  async ensureModel(harnessId: string, model: ModelDefaults): Promise<void> {
    await this.prisma.model.upsert({
      where: { harnessId_key: { harnessId, key: model.key } },
      create: { harnessId, key: model.key, name: model.name },
      update: {},
    });
  }
}
