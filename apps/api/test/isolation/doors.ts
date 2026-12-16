import { TENANT_ROUTE_PREFIX } from '../../src/tenants/tenants.constants';
import { ROUTES_OUTSIDE_A_TENANT } from '../../src/tenants/tenants-internal.constants';
// The doors of the API — every route, workflow MCP tool and loop — and the isolation each is tried
// with (D121): the one list of them. doors.spec.ts compares it with the service started: a door
// with no row, or a row with no door, fails the tests. Each family's spec
// (<family>.isolation.spec.ts) tries the doors of its family, and fails on one with no case.
//
// The scope says who "the other" is for the door:
// - tenant: a row of the tenant the caller acts in — their organization, or their own (D174) —;
//   another tenant's id is not found: another organization's, another person's own, and the caller's
//   own tenant's from their organization, and the reverse;
// - organization: what only an organization has — its teams, members and invitations, a member's
//   deactivation, activity and password link, Reassign (@OrganizationOnly()) —; another organization's
//   id is not found, and a person's own tenant is refused NOT_AN_ORGANIZATION;
// - member: a row of the caller's own — their project, connector, their work to change —;
//   another tenant's id is not found, and a teammate's is refused, changing nothing;
// - person: what is the person's, the same in every tenant of theirs — their Runner, and what it
//   reports (D175) —: a teammate's and a stranger's are refused, changing nothing; the person's
//   own tenant and organization are one person, never crossed;
// - platform: the super admin's, across the organizations (D114, D116): a member is refused;
// - secret: what its own secret opens — a password, an invitation's or a password link's token, a
//   pairing code —, before or without a member: it has no other's id to be refused, its secret being
//   its id — a registration's and a reset's code sent by email among them —; it is exempt from that
//   proof, with its reason and the spec that refuses a secret wrong, used or expired, and
//   tried for what one of organization A acts on — nothing of B's;
// - none: nobody's — reached by anyone, before any sign-in, it answers and writes nothing of any
//   organization (GET /api/health, D125).
// A loop is tried by one tick, with work in both organizations and in two members' of A.
export type DoorScope =
  'tenant' | 'organization' | 'member' | 'person' | 'platform' | 'secret' | 'none';

export type DoorFamily =
  | 'projects'
  | 'connectors'
  | 'policies'
  | 'custom-prompts'
  | 'permission-requests'
  | 'harnesses'
  | 'plans'
  | 'builder'
  | 'runs'
  | 'work'
  | 'people'
  | 'settings'
  | 'runner'
  | 'workflow-mcp'
  | 'loops'
  | 'platform'
  | 'secrets'
  | 'health';

// Why a door with a secret has no other's id to be refused, and the spec that refuses its secret
// wrong, used or expired: a path under apps/api/test/.
export interface Exemption {
  reason: string;
  spec: string;
}

export interface Door<Name extends string = string> {
  // `METHOD /path` for a route, `tool <name>` for a workflow MCP tool, `loop <name>` for a loop.
  door: Name;
  family: DoorFamily;
  scope: DoorScope;
  exempt?: Exemption;
}

const route = <Name extends string>(
  door: Name,
  family: DoorFamily,
  scope: DoorScope,
): Door<Name> => ({ door, family, scope });

const secret = <Name extends string>(door: Name, reason: string, spec: string): Door<Name> => ({
  door,
  family: 'secrets',
  scope: 'secret',
  exempt: { reason, spec },
});

export const DOORS = [
  // Projects (D48): a member's.
  route('GET /api/tenants/:tenantId/projects', 'projects', 'member'),
  route('GET /api/tenants/:tenantId/projects/scan', 'projects', 'member'),
  route('POST /api/tenants/:tenantId/projects/scan', 'projects', 'member'),
  route('GET /api/tenants/:tenantId/projects/import', 'projects', 'member'),
  route('POST /api/tenants/:tenantId/projects/import', 'projects', 'member'),
  route('PUT /api/tenants/:tenantId/projects/source', 'projects', 'member'),
  route('GET /api/tenants/:tenantId/projects/:id/branches', 'projects', 'member'),
  route('PATCH /api/tenants/:tenantId/projects/:id', 'projects', 'member'),
  route('POST /api/tenants/:tenantId/projects/:id/triage', 'projects', 'member'),

  // Connectors and their credentials (D30): a member's.
  route('GET /api/tenants/:tenantId/connectors', 'connectors', 'member'),
  route('POST /api/tenants/:tenantId/connectors', 'connectors', 'member'),
  route('PATCH /api/tenants/:tenantId/connectors/:id', 'connectors', 'member'),
  route('DELETE /api/tenants/:tenantId/connectors/:id', 'connectors', 'member'),
  route('POST /api/tenants/:tenantId/connectors/:id/check', 'connectors', 'member'),
  route('PUT /api/tenants/:tenantId/connectors/:id/credential', 'connectors', 'member'),
  route('PATCH /api/tenants/:tenantId/connectors/:id/credential', 'connectors', 'member'),
  route('DELETE /api/tenants/:tenantId/connectors/:id/credential', 'connectors', 'member'),

  // A member's Policy (D153): their own rules and command secrets.
  route('GET /api/tenants/:tenantId/policies', 'policies', 'member'),
  route('POST /api/tenants/:tenantId/policies/rules', 'policies', 'member'),
  route('DELETE /api/tenants/:tenantId/policies/rules/:id', 'policies', 'member'),
  route('POST /api/tenants/:tenantId/policies/command-secrets', 'policies', 'member'),
  route('DELETE /api/tenants/:tenantId/policies/command-secrets/:id', 'policies', 'member'),
  route('GET /api/tenants/:tenantId/policies/connectors/:id/tools', 'policies', 'member'),
  route('GET /api/tenants/:tenantId/policies/refusals', 'policies', 'member'),

  // A member's Custom prompts: theirs alone — their drafts, their versions, their active ones.
  route('GET /api/tenants/:tenantId/prompts', 'custom-prompts', 'member'),
  route('POST /api/tenants/:tenantId/prompts', 'custom-prompts', 'member'),
  route('PUT /api/tenants/:tenantId/prompts/active/:actorType', 'custom-prompts', 'member'),
  route('DELETE /api/tenants/:tenantId/prompts/active/:actorType', 'custom-prompts', 'member'),
  route('GET /api/tenants/:tenantId/prompts/:id', 'custom-prompts', 'member'),
  route('PATCH /api/tenants/:tenantId/prompts/:id', 'custom-prompts', 'member'),
  route('DELETE /api/tenants/:tenantId/prompts/:id', 'custom-prompts', 'member'),
  route('PUT /api/tenants/:tenantId/prompts/:id/draft', 'custom-prompts', 'member'),
  route('POST /api/tenants/:tenantId/prompts/:id/versions', 'custom-prompts', 'member'),
  route('GET /api/tenants/:tenantId/prompts/:id/versions/:number', 'custom-prompts', 'member'),
  route(
    'POST /api/tenants/:tenantId/prompts/:id/versions/:number/restore',
    'custom-prompts',
    'member',
  ),
  // The Default prompts' revisions: the code's texts, the same for every tenant, naming nobody.
  route('GET /api/tenants/:tenantId/prompt-revisions/:hash', 'custom-prompts', 'tenant'),
  // A member's library of blocks: the platform's built-in blocks, read by every member, and their
  // own custom blocks, theirs alone.
  route('GET /api/tenants/:tenantId/prompt-blocks', 'custom-prompts', 'member'),
  route('POST /api/tenants/:tenantId/prompt-blocks', 'custom-prompts', 'member'),
  route('POST /api/tenants/:tenantId/prompt-blocks/:id/duplicate', 'custom-prompts', 'member'),
  route('PATCH /api/tenants/:tenantId/prompt-blocks/:id', 'custom-prompts', 'member'),
  route('DELETE /api/tenants/:tenantId/prompt-blocks/:id', 'custom-prompts', 'member'),

  // A member's Permission requests (D154): their sessions', read and answered by them alone.
  route('GET /api/tenants/:tenantId/permission-requests', 'permission-requests', 'member'),
  route(
    'POST /api/tenants/:tenantId/permission-requests/:id/answer',
    'permission-requests',
    'member',
  ),

  // Harnesses and models: the catalogue's rows, each member's configuration of them (D42).
  route('GET /api/tenants/:tenantId/harnesses', 'harnesses', 'member'),
  route('POST /api/tenants/:tenantId/harnesses/:id/select', 'harnesses', 'member'),
  route('PATCH /api/tenants/:tenantId/harnesses/:id/configuration', 'harnesses', 'member'),
  route('POST /api/tenants/:tenantId/harnesses/:id/check', 'harnesses', 'member'),
  route('GET /api/tenants/:tenantId/harnesses/:id/usage', 'harnesses', 'member'),
  route('POST /api/tenants/:tenantId/harnesses/:id/usage/refresh', 'harnesses', 'member'),
  route('PUT /api/tenants/:tenantId/harnesses/:id/credential', 'harnesses', 'member'),
  route('DELETE /api/tenants/:tenantId/harnesses/:id/credential', 'harnesses', 'member'),
  route('PATCH /api/tenants/:tenantId/models/:id', 'harnesses', 'member'),

  // Plans: read by the tenant, changed by their owner (D68); reassigned in an organization (D59).
  route('GET /api/tenants/:tenantId/plans', 'plans', 'tenant'),
  route('POST /api/tenants/:tenantId/plans', 'plans', 'member'),
  route('GET /api/tenants/:tenantId/plans/epics', 'plans', 'member'),
  route('GET /api/tenants/:tenantId/plans/:id', 'plans', 'tenant'),
  route('PATCH /api/tenants/:tenantId/plans/:id', 'plans', 'member'),
  route('DELETE /api/tenants/:tenantId/plans/:id', 'plans', 'member'),
  route('POST /api/tenants/:tenantId/plans/:id/messages', 'plans', 'member'),
  route('POST /api/tenants/:tenantId/plans/:id/tickets', 'plans', 'member'),
  route('PATCH /api/tenants/:tenantId/plans/:id/tickets/:ticketId', 'plans', 'member'),
  route('DELETE /api/tenants/:tenantId/plans/:id/tickets/:ticketId', 'plans', 'member'),
  route('POST /api/tenants/:tenantId/plans/:id/tickets/:ticketId/implement', 'plans', 'member'),
  route('POST /api/tenants/:tenantId/plans/:id/adrs', 'plans', 'member'),
  route('PATCH /api/tenants/:tenantId/plans/:id/adrs/:adrId', 'plans', 'member'),
  route('DELETE /api/tenants/:tenantId/plans/:id/adrs/:adrId', 'plans', 'member'),
  route('POST /api/tenants/:tenantId/plans/:id/domain-terms', 'plans', 'member'),
  route('PATCH /api/tenants/:tenantId/plans/:id/domain-terms/:termId', 'plans', 'member'),
  route('DELETE /api/tenants/:tenantId/plans/:id/domain-terms/:termId', 'plans', 'member'),
  route('POST /api/tenants/:tenantId/plans/:id/publish', 'plans', 'member'),
  route('POST /api/tenants/:tenantId/plans/:id/implement', 'plans', 'member'),
  route('GET /api/tenants/:tenantId/plans/:id/assignees', 'plans', 'organization'),
  route('POST /api/tenants/:tenantId/plans/:id/reassign', 'plans', 'organization'),

  // The Builder: read by the tenant, changed by its owner (D64).
  route('GET /api/tenants/:tenantId/builder-tickets', 'builder', 'tenant'),
  route('GET /api/tenants/:tenantId/builder-tickets/:id', 'builder', 'tenant'),
  route('POST /api/tenants/:tenantId/builder-tickets', 'builder', 'member'),
  route('POST /api/tenants/:tenantId/builder-tickets/:id/qa-done', 'builder', 'member'),
  route('DELETE /api/tenants/:tenantId/builder-tickets/:id', 'builder', 'member'),
  route('GET /api/tenants/:tenantId/project-tickets', 'builder', 'member'),

  // Sessions and triages: read by the tenant, cancelled and removed by their owner (D70).
  route('GET /api/tenants/:tenantId/runs', 'runs', 'tenant'),
  route('GET /api/tenants/:tenantId/runs/costs', 'runs', 'tenant'),
  route('GET /api/tenants/:tenantId/runs/:id', 'runs', 'tenant'),
  route('GET /api/tenants/:tenantId/runs/:id/logs', 'runs', 'tenant'),
  route('POST /api/tenants/:tenantId/runs/:id/cancel', 'runs', 'member'),
  route('GET /api/tenants/:tenantId/triages', 'runs', 'tenant'),
  route('DELETE /api/tenants/:tenantId/triages/:id', 'runs', 'member'),

  // Work: a member's tickets and human actions, a ticket read by the tenant.
  route('GET /api/tenants/:tenantId/tickets', 'work', 'member'),
  route('GET /api/tenants/:tenantId/tickets/:id', 'work', 'tenant'),
  route('PATCH /api/tenants/:tenantId/tickets/:id', 'work', 'member'),
  route('DELETE /api/tenants/:tenantId/tickets/:id', 'work', 'member'),
  route('POST /api/tenants/:tenantId/tickets/:id/resume', 'work', 'member'),
  route('GET /api/tenants/:tenantId/human-actions', 'work', 'member'),
  route('POST /api/tenants/:tenantId/human-actions/:id/done', 'work', 'member'),
  route('POST /api/tenants/:tenantId/human-actions/:id/reopen', 'work', 'member'),
  route('POST /api/tenants/:tenantId/human-actions/:id/answers', 'work', 'member'),
  route('GET /api/tenants/:tenantId/alerts', 'work', 'member'),

  // The people of an organization: its teams, members and invitations (D41, D50, D74).
  route('GET /api/me', 'people', 'member'),
  route('POST /api/me/password', 'people', 'member'),
  route('GET /api/tenants/:tenantId/teams', 'people', 'organization'),
  route('POST /api/tenants/:tenantId/teams', 'people', 'organization'),
  route('PATCH /api/tenants/:tenantId/teams/:id', 'people', 'organization'),
  route('PUT /api/tenants/:tenantId/teams/:id/members/:memberId', 'people', 'organization'),
  route('DELETE /api/tenants/:tenantId/teams/:id/members/:memberId', 'people', 'organization'),
  route('GET /api/tenants/:tenantId/members', 'people', 'organization'),
  route('GET /api/tenants/:tenantId/members/activity', 'people', 'organization'),
  // Outcomes (D149): the member's own figures, or a team's, a member's or the organization's of their
  // organization; a person's own in their own tenant.
  route('GET /api/tenants/:tenantId/outcomes', 'people', 'tenant'),
  route('PATCH /api/tenants/:tenantId/members/:id/role', 'people', 'organization'),
  route('GET /api/tenants/:tenantId/members/:id/deactivation', 'people', 'organization'),
  route('POST /api/tenants/:tenantId/members/:id/deactivate', 'people', 'organization'),
  route('POST /api/tenants/:tenantId/members/:id/password-link', 'people', 'organization'),
  route('GET /api/tenants/:tenantId/invitations', 'people', 'organization'),
  route('POST /api/tenants/:tenantId/invitations', 'people', 'organization'),
  route('GET /api/tenants/:tenantId/invitations/:id/link', 'people', 'organization'),
  route('DELETE /api/tenants/:tenantId/invitations/:id', 'people', 'organization'),

  // What a member or their tenant configures: the workspace, the log retention (D119), the actors
  // (D45), the Runner and its worktrees.
  route('GET /api/tenants/:tenantId/workspace', 'settings', 'member'),
  route('PATCH /api/tenants/:tenantId/workspace', 'settings', 'member'),
  route('GET /api/tenants/:tenantId/settings', 'settings', 'tenant'),
  route('PATCH /api/tenants/:tenantId/settings', 'settings', 'tenant'),
  route('GET /api/tenants/:tenantId/actors', 'settings', 'tenant'),
  route('PATCH /api/tenants/:tenantId/actors/:id/configuration', 'settings', 'tenant'),
  route('PUT /api/tenants/:tenantId/actors/:id/slots', 'settings', 'member'),
  route('GET /api/runners/mine', 'settings', 'person'),
  route('DELETE /api/runners/mine', 'settings', 'person'),
  route('PUT /api/me/pause', 'settings', 'person'),
  route('GET /api/tenants/:tenantId/worktrees', 'settings', 'member'),
  route('POST /api/tenants/:tenantId/worktrees/refresh', 'settings', 'member'),
  route('DELETE /api/tenants/:tenantId/worktrees/:id', 'settings', 'member'),

  // The Runner's routes, with its token (D54, D55, D175): its person's — its stream, its reports, a run
  // of any tenant of theirs it holds.
  route('GET /api/runner/events', 'runner', 'person'),
  route('GET /api/runner/notifications', 'runner', 'person'),
  route('GET /api/runner/notification-mutes', 'runner', 'person'),
  route('PUT /api/runner/notification-mutes', 'runner', 'person'),
  route('GET /api/runner/configuration', 'runner', 'person'),
  route('POST /api/runner/hello', 'runner', 'person'),
  route('POST /api/runner/harnesses', 'runner', 'person'),
  route('POST /api/runner/scan', 'runner', 'person'),
  route('POST /api/runner/usage', 'runner', 'person'),
  route('POST /api/runner/worktrees', 'runner', 'person'),
  route('POST /api/runner/runs/:id/accepted', 'runner', 'person'),
  route('POST /api/runner/runs/:id/logs', 'runner', 'person'),
  route('POST /api/runner/runs/:id/init', 'runner', 'person'),
  route('POST /api/runner/runs/:id/result', 'runner', 'person'),
  route('POST /api/runner/runs/:id/permission-requests', 'runner', 'person'),

  // The workflow MCP server: a run's token, through its member's Runner (D94). A tool acts on what its
  // run works on, its member's project or plan; a tenant's where what it names is the tenant's once —
  // a ticket's key, a pull request tracked (D61), an error's signature (D107) — or a code host's
  // answer, read with the member's credential.
  route('POST /mcp', 'workflow-mcp', 'member'),
  route('GET /mcp', 'workflow-mcp', 'member'),
  route('DELETE /mcp', 'workflow-mcp', 'member'),
  route('tool get_state', 'workflow-mcp', 'member'),
  route('tool claim_ticket', 'workflow-mcp', 'tenant'),
  route('tool update_ticket', 'workflow-mcp', 'member'),
  route('tool add_human_action', 'workflow-mcp', 'member'),
  route('tool list_pull_requests', 'workflow-mcp', 'tenant'),
  route('tool get_pull_request', 'workflow-mcp', 'tenant'),
  route('tool list_pull_request_comments', 'workflow-mcp', 'tenant'),
  route('tool list_ci_jobs', 'workflow-mcp', 'tenant'),
  route('tool read_ci_log', 'workflow-mcp', 'tenant'),
  route('tool claim_error_signature', 'workflow-mcp', 'tenant'),
  route('tool report_created_ticket', 'workflow-mcp', 'tenant'),
  route('tool get_plan', 'workflow-mcp', 'member'),
  route('tool update_plan', 'workflow-mcp', 'member'),
  route('tool save_ticket_draft', 'workflow-mcp', 'member'),
  route('tool delete_ticket_draft', 'workflow-mcp', 'member'),
  route('tool save_adr_draft', 'workflow-mcp', 'member'),
  route('tool delete_adr_draft', 'workflow-mcp', 'member'),
  route('tool save_domain_term', 'workflow-mcp', 'member'),
  route('tool delete_domain_term', 'workflow-mcp', 'member'),
  route('tool ask_questions', 'workflow-mcp', 'member'),
  route('tool get_plan_for_publish', 'workflow-mcp', 'member'),
  route('tool record_published', 'workflow-mcp', 'member'),
  route('tool record_publish_error', 'workflow-mcp', 'member'),

  // The loops: each tenant's work with its own owner's credential, on its own rows.
  route('loop scheduler', 'loops', 'tenant'),
  route('loop pull-request-watch', 'loops', 'tenant'),
  route('loop answer-listener', 'loops', 'tenant'),
  route('loop plan-implementation', 'loops', 'tenant'),
  route('loop build-sync', 'loops', 'tenant'),
  route('loop run-log-retention', 'loops', 'tenant'),
  route('loop domain-events-replay', 'loops', 'tenant'),

  // The platform: a super admin's (D114, D116), across the organizations.
  route('POST /api/platform/organizations', 'platform', 'platform'),
  route('GET /api/platform/organizations', 'platform', 'platform'),
  route('GET /api/platform/organizations/:organizationId', 'platform', 'platform'),
  route('POST /api/platform/organizations/:organizationId/invitations', 'platform', 'platform'),
  route(
    'GET /api/platform/organizations/:organizationId/invitations/:invitationId/link',
    'platform',
    'platform',
  ),
  route(
    'DELETE /api/platform/organizations/:organizationId/invitations/:invitationId',
    'platform',
    'platform',
  ),
  route(
    'POST /api/platform/organizations/:organizationId/members/:memberId/password-link',
    'platform',
    'platform',
  ),
  // The built-in blocks of the Prompt Studio: the platform's, the same for every organization.
  route('GET /api/platform/prompt-blocks', 'platform', 'platform'),
  route('POST /api/platform/prompt-blocks', 'platform', 'platform'),
  route('PATCH /api/platform/prompt-blocks/:id', 'platform', 'platform'),
  route('DELETE /api/platform/prompt-blocks/:id', 'platform', 'platform'),
  route('POST /api/platform/super-admins', 'platform', 'platform'),
  route('POST /api/platform/super-admins/:id/password-link', 'platform', 'platform'),

  // What a secret of its own opens: a sign-in, an invitation's or a password link's token, a Runner's
  // pairing secret and code. Each tried for what organization A's secret acts on (secrets'
  // spec); a wrong, used or expired one refused in the spec its row names.
  secret(
    'POST /api/sign-in',
    'an email and its password, before any sign-in: a wrong one is refused SIGN_IN_REFUSED',
    'integration/sign-ins-http.spec.ts',
  ),
  secret(
    'POST /api/sign-ins/local',
    "the local secret of a person's machine, before any sign-in: on a hosted API there is none, and it answers LOCAL_SIGN_IN_NOT_FOUND; a wrong one is refused LOCAL_SECRET_REFUSED",
    'integration/local-sign-ins.spec.ts',
  ),
  secret(
    'DELETE /api/sign-in',
    "the sign-in's cookie, whose sign-in it ends: one ended or unknown is refused NOT_SIGNED_IN",
    'integration/sign-ins-http.spec.ts',
  ),
  secret(
    'POST /api/invitations/lookup',
    "an invitation's token, before any sign-in: one unknown, used, revoked or expired is refused",
    'integration/invitations.spec.ts',
  ),
  secret(
    'POST /api/invitations/join',
    "an invitation's token, before any sign-in: one unknown, used, revoked or expired is refused",
    'integration/invitations.spec.ts',
  ),
  secret(
    'POST /api/invitations/accept',
    "an invitation's token, accepted by the person signed in: another user's is refused",
    'integration/invitations.spec.ts',
  ),
  secret(
    'POST /api/password-links/lookup',
    "a password link's token, before any sign-in: one unknown, used or expired is refused",
    'integration/passwords.spec.ts',
  ),
  secret(
    'POST /api/password-links/use',
    "a password link's token, before any sign-in: one unknown, used or expired is refused",
    'integration/passwords.spec.ts',
  ),
  secret(
    'POST /api/runner/pairings',
    'a Runner asking to be paired, before any member: what it is given is its own code and secret',
    'integration/runner-pairing.spec.ts',
  ),
  secret(
    'POST /api/runner/pairings/claim',
    "a pairing's secret: one unknown, expired or claimed already is refused",
    'integration/runner-pairing.spec.ts',
  ),
  secret(
    'GET /api/runners/pairings/:code',
    'a pairing code a Runner printed: one unknown, expired or paired already is refused',
    'integration/runner-pairing.spec.ts',
  ),
  secret(
    'PUT /api/runners/mine',
    'a pairing code a Runner printed: one unknown, expired or paired already is refused',
    'integration/runner-pairing.spec.ts',
  ),

  // A person's own way in (D174): an email and the code sent to it, before any sign-in; an
  // organization registered by the person signed in. Their codes are secrets.
  secret(
    'POST /api/registrations',
    'an email, before any sign-in: it answers 202 and nothing else, whatever the email; what it opens is a code sent to that email',
    'integration/registrations.spec.ts',
  ),
  secret(
    'POST /api/registrations/verify',
    "a registration's code, before any sign-in: one wrong, expired, used or typed past its tries is refused REGISTRATION_CODE_REFUSED",
    'integration/registrations.spec.ts',
  ),
  secret(
    'POST /api/password-resets',
    'an email, before any sign-in: it answers 202 and nothing else, whatever the email; what it opens is a code sent to a person of that email',
    'integration/password-resets.spec.ts',
  ),
  secret(
    'POST /api/password-resets/use',
    "a reset's code, before any sign-in: one wrong, expired, used or typed past its tries is refused PASSWORD_RESET_CODE_REFUSED",
    'integration/password-resets.spec.ts',
  ),

  // Whether the service answers (D125): anyone's, nothing of anybody's.
  route('GET /api/health', 'health', 'none'),
] as const;

// Every door's name, as the table names it.
export type DoorName = (typeof DOORS)[number]['door'];

// Where a route of the work is, and nowhere else (D174): /api/tenants/:tenantId/<path>. A caller
// fills its tenant with the one it acts in (tenants.ts).
export const TENANT_PATH_PREFIX = `/api/${TENANT_ROUTE_PREFIX}`;

const pathOf = (door: string): string => door.split(' ')[1] ?? '';

// Whether a door is a route of the work, under the tenant its URL names.
export const isTenantDoor = (door: string): boolean =>
  pathOf(door).startsWith(`${TENANT_PATH_PREFIX}/`);

// The routes under /api outside a tenant, as a door names them: the person's, the contract's list
// the dashboard calls with no tenant, and the platform's, never published
// (tenants-internal.constants.ts). The inventory (doors.spec.ts) holds them to the service: a
// route under /api neither under a tenant nor one of these, or one of these with no route, fails it.
export const PATHS_OUTSIDE_A_TENANT: readonly string[] = ROUTES_OUTSIDE_A_TENANT.map(
  (path) => `/api${path}`,
);

// Whether a door's path is one of the routes outside a tenant, or under one.
export const isOutsideATenant = (door: string): boolean =>
  PATHS_OUTSIDE_A_TENANT.some(
    (path) => pathOf(door) === path || pathOf(door).startsWith(`${path}/`),
  );
