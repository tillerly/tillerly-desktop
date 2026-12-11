import { Injectable } from '@nestjs/common';
import { TenantsService } from '../tenants/tenants.service';
import { assertFound } from '../common/assert';
import { OrganizationRepository } from './organization.repository';
import { OrganizationNotFound } from './organizations.errors';
import type { OrganizationInput } from './organizations.interface';
import type { CreateOrganizationBody, OrganizationView } from './organizations.types';

// The organizations' use cases: the development seed's, and the platform's (D114) — created by a
// super admin, listed, and one found or refused as not found.
@Injectable()
export class OrganizationsService {
  constructor(
    private readonly organizations: OrganizationRepository,
    private readonly tenants: TenantsService,
  ) {}

  // Its tenant first, of the same id, in the transaction open in the call.
  async ensure(organization: OrganizationInput): Promise<void> {
    await this.tenants.ensureOrganization({ tenantId: organization.id });
    await this.organizations.ensure(organization);
  }

  async create({ name }: CreateOrganizationBody): Promise<OrganizationView> {
    const { tenantId } = await this.tenants.createOrganization();
    return this.organizations.create({ id: tenantId, name });
  }

  async list(): Promise<OrganizationView[]> {
    return this.organizations.list();
  }

  async found(id: string): Promise<OrganizationView> {
    return assertFound(await this.organizations.find(id), () => new OrganizationNotFound(id));
  }
}
