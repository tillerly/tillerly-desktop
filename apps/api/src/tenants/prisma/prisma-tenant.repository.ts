import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import type { TenantRef } from '../../tenancy/tenancy.interface';
import {
  TenantMapper,
  tenantCreatedAtSelect,
  tenantRefSelect,
  workTenantSelect,
} from '../tenant.mapper';
import type { WorkTenant } from '@tillerly/runner/protocol/tenants/tenants.types';
import { TenantRepository } from '../tenant.repository';
import type { TenantKind } from '../tenants.types';

// The tenants in PostgreSQL (D174): one made of its kind, one ensured of a given id — an
// organization's, the seed's —, what a person's Runner names it by, and when it was made.
@Injectable()
export class PrismaTenantRepository extends TenantRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: PrismaTransactions,
    private readonly mapper: TenantMapper,
  ) {
    super();
  }

  async create(kind: TenantKind): Promise<TenantRef> {
    const row = await this.transactions
      .client()
      .tenant.create({ data: this.mapper.toCreateData(kind), select: tenantRefSelect });
    return this.mapper.toRef(row);
  }

  async ensure(tenant: TenantRef, kind: TenantKind): Promise<void> {
    await this.transactions.client().tenant.upsert({
      where: { id: tenant.tenantId },
      create: this.mapper.toEnsureData(tenant, kind),
      update: {},
    });
  }

  async workTenantOf({ tenantId }: TenantRef): Promise<WorkTenant | null> {
    const row = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: workTenantSelect,
    });
    return row && this.mapper.toWorkTenant(row);
  }

  async createdAt({ tenantId }: TenantRef): Promise<string | null> {
    const row = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: tenantCreatedAtSelect,
    });
    return row && this.mapper.toCreatedAt(row);
  }
}
