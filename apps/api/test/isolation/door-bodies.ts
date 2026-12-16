import type { z } from 'zod';
import type {
  claimPairingBodySchema,
  requestPairingBodySchema,
} from '@tillerly/runner/protocol/runners/runners.validators';
import type {
  runnerHarnessesBodySchema,
  runnerHelloBodySchema,
  runnerInitBodySchema,
  runnerLogsBodySchema,
  runnerResultBodySchema,
  runnerScanBodySchema,
  runnerUsageBodySchema,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.validators';
import type { runnerWorktreesBodySchema } from '@tillerly/runner/protocol/worktrees/worktrees.validators';
import type { notificationMutesSchema } from '../../src/notifications/notifications.validators';
import type { permissionAskedSchema } from '@tillerly/runner/protocol/policies/policies.validators';
import type { answerPermissionRequestBodySchema } from '../../src/permission-requests/permission-requests.validators';
import type {
  updateActorConfigurationBodySchema,
  updateResolverSlotsBodySchema,
} from '../../src/actors/actors.validators';
import type { startBuilderTicketBodySchema } from '../../src/builder/builder.validators';
import type { answerQuestionsBodySchema } from '../../src/work/stops/stops.validators';
import type {
  createConnectorBodySchema,
  updateConnectorBodySchema,
} from '../../src/connectors/connectors.validators';
import type {
  addCommandSecretBodySchema,
  addPolicyRuleBodySchema,
} from '../../src/policies/policies.validators';
import type {
  activateVersionBodySchema,
  createPromptBodySchema,
  renamePromptBodySchema,
  saveDraftBodySchema,
  saveVersionBodySchema,
} from '../../src/custom-prompts/custom-prompts.validators';
import type {
  createPromptBlockBodySchema,
  duplicatePromptBlockBodySchema,
  updatePromptBlockBodySchema,
} from '../../src/custom-prompts/prompt-blocks/prompt-blocks.validators';
import type {
  createBuiltinBlockBodySchema,
  updateBuiltinBlockBodySchema,
} from '../../src/custom-prompts/prompt-blocks/platform-prompt-blocks.validators';
import type {
  credentialInputBodySchema,
  credentialUpdateBodySchema,
} from '../../src/credentials/credentials.validators';
import type {
  updateHarnessConfigurationBodySchema,
  updateModelBodySchema,
} from '../../src/harnesses/harnesses.validators';
import type {
  acceptInvitationBodySchema,
  createInvitationBodySchema,
  joinInvitationBodySchema,
  lookupInvitationBodySchema,
} from '../../src/invitations/invitations.validators';
import type { platformInvitationBodySchema } from '../../src/invitations/platform-invitations.validators';
import type {
  addHumanActionShape,
  askQuestionsShape,
  claimErrorSignatureShape,
  claimTicketShape,
  draftIdShape,
  getPullRequestShape,
  listCiJobsShape,
  listPullRequestCommentsShape,
  readCiLogShape,
  recordPublishedShape,
  recordPublishErrorShape,
  reportCreatedTicketShape,
  saveAdrDraftShape,
  saveDomainTermShape,
  saveTicketDraftShape,
  updatePlanShape,
  updateTicketShape,
} from '../../src/mcp/mcp.validators';
import type { memberRoleBodySchema } from '../../src/members/members.validators';
import type { updateTenantSettingsBodySchema } from '../../src/tenant-settings/tenant-settings.validators';
import type { createOrganizationBodySchema } from '../../src/organizations/organizations.validators';
import type {
  lookupPasswordLinkBodySchema,
  usePasswordLinkBodySchema,
} from '../../src/password-links/password-links.validators';
import type { createSuperAdminBodySchema } from '../../src/platform/platform.validators';
import type {
  adrDraftBodySchema,
  domainTermBodySchema,
  ticketDraftBodySchema,
} from '../../src/plans/drafts/drafts.validators';
import type {
  createPlanBodySchema,
  messageBodySchema,
  updatePlanBodySchema,
} from '../../src/plans/plans.validators';
import type {
  importBodySchema,
  projectsSourceBodySchema,
  updateProjectBodySchema,
} from '../../src/projects/projects.validators';
import type { reassignBodySchema } from '../../src/reassign/reassign.validators';
import type { pauseBodySchema } from '../../src/runs/pause/pause.validators';
import type { pairRunnerBodySchema } from '../../src/runners/runners.validators';
import type { updateWorkspaceBodySchema } from '../../src/settings/settings.validators';
import type {
  changePasswordBodySchema,
  signInBodySchema,
} from '../../src/sign-ins/sign-ins.validators';
import type { localSignInBodySchema } from '../../src/sign-ins/local/local-sign-ins.validators';
import type { teamBodySchema, teamMemberBodySchema } from '../../src/teams/teams.validators';
import type { userTicketPatchBodySchema } from '../../src/work/work.validators';
import type {
  passwordResetBodySchema,
  usePasswordResetBodySchema,
} from '../../src/password-resets/password-resets.validators';
import type {
  registrationBodySchema,
  verifyRegistrationBodySchema,
} from '../../src/registrations/registrations.validators';
import type { DoorName } from './doors';

// The body each door takes, as its controller's schema reads it (z.input of the schema of its
// @Body): the contract, so that a case sends what the door accepts or does not compile. A door with
// no body takes none; a workflow MCP tool takes its call through POST /mcp.

type BodyOf<Schema extends z.ZodType> = z.input<Schema>;

// The arguments of each workflow MCP tool, as its shape in mcp.validators.ts reads them; none for a
// tool with no input.
type ArgumentsOf<Shape extends z.ZodRawShape> = z.input<z.ZodObject<Shape>>;
type NoArguments = Record<string, never>;

// What each door of the isolation audit takes (D121): a route's body, as its controller's schema
// reads it, and a workflow MCP tool's arguments, as its shape in mcp.validators.ts reads them — so
// that a case sends what the door accepts or does not compile.
//
// The arguments each tool is called with, by its name.
export interface ToolArguments {
  get_state: NoArguments;
  claim_ticket: ArgumentsOf<typeof claimTicketShape>;
  update_ticket: ArgumentsOf<typeof updateTicketShape>;
  add_human_action: ArgumentsOf<typeof addHumanActionShape>;
  list_pull_requests: NoArguments;
  get_pull_request: ArgumentsOf<typeof getPullRequestShape>;
  list_pull_request_comments: ArgumentsOf<typeof listPullRequestCommentsShape>;
  list_ci_jobs: ArgumentsOf<typeof listCiJobsShape>;
  read_ci_log: ArgumentsOf<typeof readCiLogShape>;
  claim_error_signature: ArgumentsOf<typeof claimErrorSignatureShape>;
  report_created_ticket: ArgumentsOf<typeof reportCreatedTicketShape>;
  get_plan: NoArguments;
  update_plan: ArgumentsOf<typeof updatePlanShape>;
  save_ticket_draft: ArgumentsOf<typeof saveTicketDraftShape>;
  delete_ticket_draft: ArgumentsOf<typeof draftIdShape>;
  save_adr_draft: ArgumentsOf<typeof saveAdrDraftShape>;
  delete_adr_draft: ArgumentsOf<typeof draftIdShape>;
  save_domain_term: ArgumentsOf<typeof saveDomainTermShape>;
  delete_domain_term: ArgumentsOf<typeof draftIdShape>;
  ask_questions: ArgumentsOf<typeof askQuestionsShape>;
  get_plan_for_publish: NoArguments;
  record_published: ArgumentsOf<typeof recordPublishedShape>;
  record_publish_error: ArgumentsOf<typeof recordPublishErrorShape>;
}

export type ToolName = keyof ToolArguments;

// A call of a tool: its name and its arguments, one of the tools' own.
export type ToolCall = {
  [Tool in ToolName]: { name: Tool; arguments: ToolArguments[Tool] };
}[ToolName];

// A request to the workflow MCP server, in JSON-RPC: its tools listed, or one of them called.
export interface ToolsList {
  jsonrpc: '2.0';
  id: number;
  method: 'tools/list';
}

export interface ToolCallRequest {
  jsonrpc: '2.0';
  id: number;
  method: 'tools/call';
  params: ToolCall;
}

export type McpRequest = ToolsList | ToolCallRequest;

// The doors whose body is a schema of a controller, each with its body; its keys are doors of
// doors.ts (a key that is none fails to compile).
type OfDoors<Bodies extends { [Door in keyof Bodies]: Door extends DoorName ? unknown : never }> =
  Bodies;

export type DoorBodies = OfDoors<{
  'POST /api/tenants/:tenantId/projects/import': BodyOf<typeof importBodySchema>;
  'PUT /api/tenants/:tenantId/projects/source': BodyOf<typeof projectsSourceBodySchema>;
  'PATCH /api/tenants/:tenantId/projects/:id': BodyOf<typeof updateProjectBodySchema>;
  'POST /api/tenants/:tenantId/connectors': BodyOf<typeof createConnectorBodySchema>;
  'PATCH /api/tenants/:tenantId/connectors/:id': BodyOf<typeof updateConnectorBodySchema>;
  'PUT /api/tenants/:tenantId/connectors/:id/credential': BodyOf<typeof credentialInputBodySchema>;
  'PATCH /api/tenants/:tenantId/connectors/:id/credential': BodyOf<
    typeof credentialUpdateBodySchema
  >;
  'POST /api/tenants/:tenantId/policies/rules': BodyOf<typeof addPolicyRuleBodySchema>;
  'POST /api/tenants/:tenantId/policies/command-secrets': BodyOf<typeof addCommandSecretBodySchema>;
  'POST /api/tenants/:tenantId/prompts': BodyOf<typeof createPromptBodySchema>;
  'PUT /api/tenants/:tenantId/prompts/active/:actorType': BodyOf<typeof activateVersionBodySchema>;
  'PATCH /api/tenants/:tenantId/prompts/:id': BodyOf<typeof renamePromptBodySchema>;
  'PUT /api/tenants/:tenantId/prompts/:id/draft': BodyOf<typeof saveDraftBodySchema>;
  'POST /api/tenants/:tenantId/prompts/:id/versions': BodyOf<typeof saveVersionBodySchema>;
  'POST /api/tenants/:tenantId/prompt-blocks': BodyOf<typeof createPromptBlockBodySchema>;
  'POST /api/tenants/:tenantId/prompt-blocks/:id/duplicate': BodyOf<
    typeof duplicatePromptBlockBodySchema
  >;
  'PATCH /api/tenants/:tenantId/prompt-blocks/:id': BodyOf<typeof updatePromptBlockBodySchema>;
  'PATCH /api/tenants/:tenantId/harnesses/:id/configuration': BodyOf<
    typeof updateHarnessConfigurationBodySchema
  >;
  'PUT /api/tenants/:tenantId/harnesses/:id/credential': BodyOf<typeof credentialInputBodySchema>;
  'PATCH /api/tenants/:tenantId/models/:id': BodyOf<typeof updateModelBodySchema>;
  'POST /api/tenants/:tenantId/plans': BodyOf<typeof createPlanBodySchema>;
  'PATCH /api/tenants/:tenantId/plans/:id': BodyOf<typeof updatePlanBodySchema>;
  'POST /api/tenants/:tenantId/plans/:id/messages': BodyOf<typeof messageBodySchema>;
  'POST /api/tenants/:tenantId/plans/:id/tickets': BodyOf<typeof ticketDraftBodySchema>;
  'PATCH /api/tenants/:tenantId/plans/:id/tickets/:ticketId': BodyOf<typeof ticketDraftBodySchema>;
  'POST /api/tenants/:tenantId/plans/:id/adrs': BodyOf<typeof adrDraftBodySchema>;
  'PATCH /api/tenants/:tenantId/plans/:id/adrs/:adrId': BodyOf<typeof adrDraftBodySchema>;
  'POST /api/tenants/:tenantId/plans/:id/domain-terms': BodyOf<typeof domainTermBodySchema>;
  'PATCH /api/tenants/:tenantId/plans/:id/domain-terms/:termId': BodyOf<
    typeof domainTermBodySchema
  >;
  'POST /api/tenants/:tenantId/plans/:id/reassign': BodyOf<typeof reassignBodySchema>;
  'POST /api/tenants/:tenantId/builder-tickets': BodyOf<typeof startBuilderTicketBodySchema>;
  'PATCH /api/tenants/:tenantId/tickets/:id': BodyOf<typeof userTicketPatchBodySchema>;
  'POST /api/tenants/:tenantId/human-actions/:id/answers': BodyOf<typeof answerQuestionsBodySchema>;
  'POST /api/me/password': BodyOf<typeof changePasswordBodySchema>;
  'POST /api/tenants/:tenantId/teams': BodyOf<typeof teamBodySchema>;
  'PATCH /api/tenants/:tenantId/teams/:id': BodyOf<typeof teamBodySchema>;
  'PUT /api/tenants/:tenantId/teams/:id/members/:memberId': BodyOf<typeof teamMemberBodySchema>;
  'PATCH /api/tenants/:tenantId/members/:id/role': BodyOf<typeof memberRoleBodySchema>;
  'POST /api/tenants/:tenantId/invitations': BodyOf<typeof createInvitationBodySchema>;
  'PATCH /api/tenants/:tenantId/workspace': BodyOf<typeof updateWorkspaceBodySchema>;
  'PATCH /api/tenants/:tenantId/settings': BodyOf<typeof updateTenantSettingsBodySchema>;
  'PATCH /api/tenants/:tenantId/actors/:id/configuration': BodyOf<
    typeof updateActorConfigurationBodySchema
  >;
  'PUT /api/tenants/:tenantId/actors/:id/slots': BodyOf<typeof updateResolverSlotsBodySchema>;
  'POST /api/runner/hello': BodyOf<typeof runnerHelloBodySchema>;
  'PUT /api/runner/notification-mutes': BodyOf<typeof notificationMutesSchema>;
  'POST /api/runner/harnesses': BodyOf<typeof runnerHarnessesBodySchema>;
  'POST /api/runner/scan': BodyOf<typeof runnerScanBodySchema>;
  'POST /api/runner/usage': BodyOf<typeof runnerUsageBodySchema>;
  'POST /api/runner/worktrees': BodyOf<typeof runnerWorktreesBodySchema>;
  'POST /api/runner/runs/:id/logs': BodyOf<typeof runnerLogsBodySchema>;
  'POST /api/runner/runs/:id/init': BodyOf<typeof runnerInitBodySchema>;
  'POST /api/runner/runs/:id/result': BodyOf<typeof runnerResultBodySchema>;
  'POST /api/runner/runs/:id/permission-requests': BodyOf<typeof permissionAskedSchema>;
  'POST /api/tenants/:tenantId/permission-requests/:id/answer': BodyOf<
    typeof answerPermissionRequestBodySchema
  >;
  'POST /mcp': McpRequest;
  'POST /api/platform/organizations': BodyOf<typeof createOrganizationBodySchema>;
  'POST /api/platform/organizations/:organizationId/invitations': BodyOf<
    typeof platformInvitationBodySchema
  >;
  'POST /api/platform/super-admins': BodyOf<typeof createSuperAdminBodySchema>;
  'POST /api/platform/prompt-blocks': BodyOf<typeof createBuiltinBlockBodySchema>;
  'PATCH /api/platform/prompt-blocks/:id': BodyOf<typeof updateBuiltinBlockBodySchema>;
  'POST /api/sign-in': BodyOf<typeof signInBodySchema>;
  'POST /api/sign-ins/local': BodyOf<typeof localSignInBodySchema>;
  'POST /api/invitations/lookup': BodyOf<typeof lookupInvitationBodySchema>;
  'POST /api/invitations/join': BodyOf<typeof joinInvitationBodySchema>;
  'POST /api/invitations/accept': BodyOf<typeof acceptInvitationBodySchema>;
  'POST /api/password-links/lookup': BodyOf<typeof lookupPasswordLinkBodySchema>;
  'POST /api/password-links/use': BodyOf<typeof usePasswordLinkBodySchema>;
  'POST /api/runner/pairings': BodyOf<typeof requestPairingBodySchema>;
  'POST /api/runner/pairings/claim': BodyOf<typeof claimPairingBodySchema>;
  'PUT /api/runners/mine': BodyOf<typeof pairRunnerBodySchema>;
  'PUT /api/me/pause': BodyOf<typeof pauseBodySchema>;
  'POST /api/registrations': BodyOf<typeof registrationBodySchema>;
  'POST /api/registrations/verify': BodyOf<typeof verifyRegistrationBodySchema>;
  'POST /api/password-resets': BodyOf<typeof passwordResetBodySchema>;
  'POST /api/password-resets/use': BodyOf<typeof usePasswordResetBodySchema>;
}>;

// The body a door's request carries: its controller's, a tool's call, or none.
export type DoorBodyOf<Door extends DoorName> = Door extends keyof DoorBodies
  ? DoorBodies[Door]
  : Door extends `tool ${ToolName}`
    ? ToolCallRequest
    : never;

// The empty JSON body a write with no body of its own is sent with, as the dashboard sends it.
export type EmptyBody = Record<string, never>;

// Every body a caller of the service sends.
export type RequestBody = DoorBodies[keyof DoorBodies] | EmptyBody;
