import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { OrganizationMapper, organizationViewSelect } from '../organization.mapper';
import { OrganizationRepository } from '../organization.repository';
import type { OrganizationInput } from '../organizations.interface';
import type { OrganizationView } from '../organizations.types';

// The organizations in PostgreSQL, each written once its tenant is: the seed's ensured, the
// platform's created, every one listed, one found by its id.
@Injectable()
export class PrismaOrganizationRepository extends OrganizationRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: PrismaTransactions,
    private readonly mapper: OrganizationMapper,
  ) {
    super();
  }

  async ensure(organization: OrganizationInput): Promise<void> {
    await this.transactions.client().organization.upsert({
      where: { id: organization.id },
      create: this.mapper.toCreateData(organization),
      update: {},
    });
  }

  async create(organization: OrganizationInput): Promise<OrganizationView> {
    const row = await this.transactions.client().organization.create({
      data: this.mapper.toCreateData(organization),
      select: organizationViewSelect,
    });
    return this.mapper.toView(row);
  }

  async list(): Promise<OrganizationView[]> {
    const rows = await this.prisma.organization.findMany({
      select: organizationViewSelect,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => this.mapper.toView(row));
  }

  async find(id: string): Promise<OrganizationView | null> {
    const row = await this.prisma.organization.findUnique({
      where: { id },
      select: organizationViewSelect,
    });
    return row && this.mapper.toView(row);
  }
}
