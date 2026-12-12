import { Module } from '@nestjs/common';
import { TenantsModule } from '../tenants/tenants.module';
import { PrismaOrganizationRepository } from './prisma/prisma-organization.repository';
import { OrganizationMapper } from './organization.mapper';
import { OrganizationRepository } from './organization.repository';
import { OrganizationsService } from './organizations.service';

// The organizations, each one to one with its tenant (D174): made by the platform and the seed, its
// tenant first, listed and found.
@Module({
  imports: [TenantsModule],
  providers: [
    OrganizationsService,
    OrganizationMapper,
    { provide: OrganizationRepository, useClass: PrismaOrganizationRepository },
  ],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}
