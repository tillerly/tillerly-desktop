import { PLATFORM_PATH } from '../common/platform.constants';
import { ROUTES_OF_THE_PERSON } from './tenants.constants';

// Every route under /api outside a tenant: the person's, which the dashboard calls
// (ROUTES_OF_THE_PERSON), and the platform's, a super admin's, which are never published with the
// contracts. The isolation suite's inventory holds this list to the API's routes
// (doors.ts). No contract imports this file.
export const ROUTES_OUTSIDE_A_TENANT: readonly string[] = ROUTES_OF_THE_PERSON.concat(
  `/${PLATFORM_PATH}`,
);
