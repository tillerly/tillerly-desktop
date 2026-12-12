import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import type { TenantRef } from '../../tenancy/tenancy.interface';
import {
  logRetentionSelect,
  TenantSettingsMapper,
  tenantSettingsViewSelect,
} from '../tenant-settings.mapper';
import { TenantSettingsRepository } from '../tenant-settings.repository';
import type { LogRetention } from '../tenant-settings.interface';
import type { UpdateTenantSettingsBody, TenantSettingsView } from '../tenant-settings.types';

// A tenant's settings in PostgreSQL (D119), one row per tenant: ensured with the tenant, read,
// changed in one statement, and every tenant's log retention, for the runs' loop.
@Injectable()
export class PrismaTenantSettingsRepository extends TenantSettingsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: PrismaTransactions,
    private readonly mapper: TenantSettingsMapper,
  ) {
    super();
  }

  // The key is the tenant's: a row already there is left as it is.
  async ensure(tenantId: string): Promise<void> {
    await this.transactions.client().tenantSettings.upsert({
      where: { tenantId },
      create: { tenantId },
      update: {},
    });
  }

  async find({ tenantId }: TenantRef): Promise<TenantSettingsView | null> {
    const row = await this.prisma.tenantSettings.findUnique({
      where: { tenantId },
      select: tenantSettingsViewSelect,
    });
    return row && this.mapper.toView(row);
  }

  // One statement: the CHECK refuses a retention out of its bounds, which the body's schema refused
  // first.
  async update({ tenantId }: TenantRef, body: UpdateTenantSettingsBody): Promise<number> {
    const { count } = await this.prisma.tenantSettings.updateMany({
      where: { tenantId },
      data: this.mapper.toUpdateData(body),
    });
    return count;
  }

  async logRetentions(): Promise<LogRetention[]> {
    const rows = await this.prisma.tenantSettings.findMany({
      select: logRetentionSelect,
      orderBy: { tenantId: 'asc' },
    });
    return rows.map((row) => this.mapper.toLogRetention(row));
  }
}
