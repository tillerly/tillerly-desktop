import { Module } from '@nestjs/common';
import { TenantsModule } from '../tenants/tenants.module';
import { PrismaOrganizationRepository } from './prisma/prisma-organization.repository';
import { OrganizationMapper } from './organization.mapper';
import { OrganizationRepository } from './organization.repository';
import { OrganizationsService } from './organizations.service';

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
