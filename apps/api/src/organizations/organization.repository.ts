import type { OrganizationInput } from './organizations.interface';
import type { OrganizationView } from './organizations.types';

// The organizations (D25): a company using the service.
export abstract class OrganizationRepository {
  // Creates the organization when no row has its id; an existing one is left as it is. In the
  // transaction open in the call, as create: an organization is made with its settings (D119).
  abstract ensure(organization: OrganizationInput): Promise<void>;

  // A new organization, of its tenant's id and by its name (D114).
  abstract create(organization: OrganizationInput): Promise<OrganizationView>;

  // Every organization, oldest first.
  abstract list(): Promise<OrganizationView[]>;

  abstract find(id: string): Promise<OrganizationView | null>;
}
