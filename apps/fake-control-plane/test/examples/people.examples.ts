import {
  ACME_IDS,
  ACME_TEAM,
  ACME_TENANT,
  COLLEAGUE,
  PERSONAL_TENANT,
  SAM_IN_ACME,
} from '../../src/world/world.constants';
import {
  EXAMPLE_ACCEPT_TOKEN,
  EXAMPLE_INVITATION_IDS,
  EXAMPLE_JOIN_TOKEN,
} from '../../src/invitations/invitations.constants';
import { EXAMPLE_PASSWORD_LINK_TOKEN } from '../../src/passwords/passwords.constants';
import { EXAMPLE_ONE_TIME_CODE } from '../../src/people/people.constants';
import type { RouteExample } from '../support/support.interface';

const SAM = `/api/members/${SAM_IN_ACME.id}`;
const PLATFORM = `/api/teams/${ACME_TEAM.id}`;
const NEW_PASSWORD = 'a new password, long enough';
const REGISTERED = { email: 'taylor@example.com', name: 'Taylor Example', password: NEW_PASSWORD };

// Every route of the people and the settings, in an order that runs on a fresh world: the reads
// first, each write after the reads it would change, the deletions last. The example person signed in
// unless `as` says otherwise; the secrets are the example's (invitations, a password link, the code).
export const PEOPLE_EXAMPLES: RouteExample[] = [
  { door: 'GET /api/me', path: '/api/me', status: 200 },
  { door: 'GET /api/members', path: '/api/members', status: 200 },
  { door: 'GET /api/members/activity', path: '/api/members/activity', status: 200 },
  { door: 'GET /api/members/:id/deactivation', path: `${SAM}/deactivation`, status: 200 },
  {
    door: 'PATCH /api/members/:id/role',
    path: `${SAM}/role`,
    body: { role: 'admin' },
    status: 200,
  },
  {
    door: 'POST /api/members/:id/password-link',
    path: `${SAM}/password-link`,
    body: {},
    status: 201,
  },
  { door: 'GET /api/teams', path: '/api/teams', status: 200 },
  { door: 'POST /api/teams', path: '/api/teams', body: { name: 'Payments' }, status: 201 },
  { door: 'PATCH /api/teams/:id', path: PLATFORM, body: { name: 'Platform core' }, status: 200 },
  {
    door: 'PUT /api/teams/:id/members/:memberId',
    path: `${PLATFORM}/members/${SAM_IN_ACME.id}`,
    body: { role: 'admin' },
    status: 200,
  },
  { door: 'GET /api/invitations', path: '/api/invitations', status: 200 },
  {
    door: 'POST /api/invitations',
    path: '/api/invitations',
    body: {
      email: 'alex@acme.example.com',
      organizationRole: 'member',
      teamId: ACME_TEAM.id,
      teamRole: 'member',
    },
    status: 201,
  },
  {
    door: 'GET /api/invitations/:id/link',
    path: `/api/invitations/${EXAMPLE_INVITATION_IDS.join}/link`,
    status: 200,
  },
  {
    door: 'POST /api/invitations/lookup',
    path: '/api/invitations/lookup',
    body: { token: EXAMPLE_JOIN_TOKEN },
    as: 'anyone',
    status: 200,
  },
  {
    door: 'POST /api/invitations/join',
    path: '/api/invitations/join',
    body: { token: EXAMPLE_JOIN_TOKEN, name: 'Jordan Lee', password: NEW_PASSWORD },
    as: 'anyone',
    status: 200,
  },
  {
    door: 'POST /api/invitations/accept',
    path: '/api/invitations/accept',
    body: { token: EXAMPLE_ACCEPT_TOKEN },
    status: 200,
  },
  {
    door: 'POST /api/registrations',
    path: '/api/registrations',
    body: REGISTERED,
    as: 'anyone',
    status: 202,
  },
  {
    door: 'POST /api/registrations/verify',
    path: '/api/registrations/verify',
    body: { email: REGISTERED.email, code: EXAMPLE_ONE_TIME_CODE, password: NEW_PASSWORD },
    as: 'anyone',
    status: 200,
  },
  {
    door: 'POST /api/password-links/lookup',
    path: '/api/password-links/lookup',
    body: { token: EXAMPLE_PASSWORD_LINK_TOKEN },
    as: 'anyone',
    status: 200,
  },
  {
    door: 'POST /api/password-links/use',
    path: '/api/password-links/use',
    body: { token: EXAMPLE_PASSWORD_LINK_TOKEN, password: NEW_PASSWORD },
    as: 'anyone',
    status: 204,
  },
  {
    door: 'POST /api/password-resets',
    path: '/api/password-resets',
    body: { email: COLLEAGUE.email },
    as: 'anyone',
    status: 202,
  },
  {
    door: 'POST /api/password-resets/use',
    path: '/api/password-resets/use',
    body: { email: COLLEAGUE.email, code: EXAMPLE_ONE_TIME_CODE, password: NEW_PASSWORD },
    as: 'anyone',
    status: 200,
  },
  { door: 'GET /api/organization/settings', path: '/api/organization/settings', status: 200 },
  {
    door: 'PATCH /api/organization/settings',
    path: '/api/organization/settings',
    body: { logRetentionDays: 60 },
    status: 200,
  },
  {
    door: 'GET /api/tenants/:tenantId/settings',
    path: `/api/tenants/${PERSONAL_TENANT.id}/settings`,
    status: 200,
  },
  {
    door: 'PATCH /api/tenants/:tenantId/settings',
    path: `/api/tenants/${ACME_TENANT.id}/settings`,
    body: { logRetentionDays: 90 },
    status: 200,
  },
  { door: 'GET /api/actors', path: '/api/actors', status: 200 },
  {
    door: 'PATCH /api/actors/:id/configuration',
    path: `/api/actors/${ACME_IDS.resolverActor}/configuration`,
    body: { instances: 4 },
    status: 200,
  },
  {
    door: 'PUT /api/actors/:id/slots',
    path: `/api/actors/${ACME_IDS.resolverActor}/slots`,
    body: { slots: 3 },
    status: 200,
  },
  { door: 'GET /api/alerts', path: '/api/alerts', status: 200 },
  {
    door: 'GET /api/outcomes',
    path: '/api/outcomes?scope=organization&from=2026-11-01&to=2026-11-30&bucket=week&tz=UTC',
    status: 200,
  },
  { door: 'GET /api/health', path: '/api/health', as: 'anyone', status: 200 },
  {
    door: 'DELETE /api/teams/:id/members/:memberId',
    path: `${PLATFORM}/members/${SAM_IN_ACME.id}`,
    status: 200,
  },
  {
    door: 'DELETE /api/invitations/:id',
    path: `/api/invitations/${EXAMPLE_INVITATION_IDS.revoke}`,
    status: 204,
  },
  { door: 'POST /api/members/:id/deactivate', path: `${SAM}/deactivate`, body: {}, status: 204 },
];
