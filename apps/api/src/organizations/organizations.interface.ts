// An organization written by its id, when it is missing (the development seed).
export interface OrganizationInput {
  id: string;
  name: string;
}

// How many rows of one kind an organization has (its teams, its open invitations): what each family
// counts for the platform's list of organizations (D114).
export interface OrganizationCount {
  organizationId: string;
  count: number;
}
