import { ACME_TENANT } from '../../src/world/world.constants';

// Where the tests call a route of the work: under Acme, the tenant the example person works in. The
// API serves a route of the work under its tenant only (/api/tenants/:tenantId/<path>, D174).
export const ACME_API = `/api/tenants/${ACME_TENANT.id}`;
