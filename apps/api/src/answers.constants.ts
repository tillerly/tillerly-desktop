import type { z } from 'zod';
import { actorViewSchema, actorViewsSchema } from './actors/actors.validators';
import {
  builderTicketDetailViewSchema,
  builderTicketViewsSchema,
} from './builder/builder.validators';
import { projectTicketsViewSchema } from './builder/project-tickets/project-tickets.validators';
import { connectorViewSchema, connectorViewsSchema } from './connectors/connectors.validators';
import {
  draftSavedViewSchema,
  promptLibraryViewSchema,
  promptRevisionViewSchema,
  promptVersionViewSchema,
  promptViewSchema,
} from './custom-prompts/custom-prompts.validators';
import {
  promptBlockViewSchema,
  promptBlockViewsSchema,
} from './custom-prompts/prompt-blocks/prompt-blocks.validators';
import { deactivationViewSchema } from './deactivation/deactivation.validators';
import { verifiedRegistrationViewSchema } from './registrations/registrations.validators';
import {
  harnessUsageViewSchema,
  harnessViewSchema,
  harnessViewsSchema,
} from './harnesses/harnesses.validators';
import {
  acceptedInvitationViewSchema,
  createdInvitationViewSchema,
  invitationLinkViewSchema,
  invitationOfferViewSchema,
  invitationViewsSchema,
} from './invitations/invitations.validators';
import { memberActivityViewsSchema } from './member-activity/member-activity.validators';
import { meViewSchema, memberViewSchema, memberViewsSchema } from './members/members.validators';
import { tenantSettingsViewSchema } from './tenant-settings/tenant-settings.validators';
import { outcomesViewSchema } from './outcomes/outcomes.validators';
import { alertsSchema } from './overview/overview.validators';
import {
  passwordLinkOfferViewSchema,
  passwordLinkViewSchema,
} from './password-links/password-links.validators';
import {
  permissionRequestViewSchema,
  permissionRequestViewsSchema,
} from './permission-requests/permission-requests.validators';
import {
  planAdrViewSchema,
  planDetailViewSchema,
  planDomainTermViewSchema,
  planEpicsViewSchema,
  planSummaryViewPageSchema,
  planTicketViewSchema,
} from './plans/plans.validators';
import {
  commandSecretViewSchema,
  connectorToolsViewSchema,
  policyRefusalsViewSchema,
  policyRuleViewSchema,
  policyViewSchema,
} from './policies/policies.validators';
import {
  branchesViewSchema,
  importResultSchema,
  importablePageSchema,
  projectViewSchema,
  projectViewsSchema,
  scanViewSchema,
} from './projects/projects.validators';
import { planAssigneesViewSchema } from './reassign/reassign.validators';
import { myRunnerViewSchema, pairingRequestViewSchema } from './runners/runners.validators';
import { queuedRunViewSchema } from './runs/runs.validators';
import {
  costTotalsSchema,
  runDetailViewSchema,
  runLogViewsSchema,
  runViewPageSchema,
  triageRunViewPageSchema,
} from './runs/views/views.validators';
import { workspaceSettingsSchema } from './settings/settings.validators';
import { teamViewSchema, teamViewsSchema } from './teams/teams.validators';
import {
  humanActionViewPageSchema,
  humanActionViewSchema,
} from './work/human-actions/human-actions.validators';
import { resumeResultSchema, ticketViewSchema } from './work/work.validators';
import { worktreesViewSchema } from './worktrees/worktrees.validators';

// What the API answers on each route the dashboard reads (D177): the schema of its answer,
// keyed by the route as Nest declares it, `METHOD /api/path/:param` — the doors of
// test/isolation/doors.ts. A refusal answers errorAnswerSchema (common.validators) on any of them;
// a Tillerly Desktop under the minimum, 426 with the protocol's updateRequiredAnswerSchema (D173,
// desktop-versions/), on any of them too.
// The API's integration tests and the end-to-end tests parse every answer they meet with it, and
// with the table of each published version of Tillerly Desktop once one exists (desktop-v*): the
// table of a version is what that version reads. The control panel's routes are not the dashboard's,
// and stay out (D178).
export const ANSWERS = {
  'GET /api/actors': actorViewsSchema,
  'PATCH /api/actors/:id/configuration': actorViewSchema,
  'PUT /api/actors/:id/slots': actorViewSchema,
  'GET /api/alerts': alertsSchema,
  'GET /api/builder-tickets': builderTicketViewsSchema,
  'POST /api/builder-tickets': builderTicketDetailViewSchema,
  'GET /api/builder-tickets/:id': builderTicketDetailViewSchema,
  'POST /api/builder-tickets/:id/qa-done': builderTicketDetailViewSchema,
  'GET /api/connectors': connectorViewsSchema,
  'POST /api/connectors': connectorViewSchema,
  'PATCH /api/connectors/:id': connectorViewSchema,
  'POST /api/connectors/:id/check': connectorViewSchema,
  'PUT /api/connectors/:id/credential': connectorViewSchema,
  'PATCH /api/connectors/:id/credential': connectorViewSchema,
  'DELETE /api/connectors/:id/credential': connectorViewSchema,
  'GET /api/harnesses': harnessViewsSchema,
  'POST /api/harnesses/:id/select': harnessViewSchema,
  'PATCH /api/harnesses/:id/configuration': harnessViewSchema,
  'GET /api/harnesses/:id/usage': harnessUsageViewSchema,
  'PUT /api/harnesses/:id/credential': harnessViewSchema,
  'DELETE /api/harnesses/:id/credential': harnessViewSchema,
  'PATCH /api/models/:id': harnessViewSchema,
  'GET /api/human-actions': humanActionViewPageSchema,
  'POST /api/human-actions/:id/done': humanActionViewSchema,
  'POST /api/human-actions/:id/reopen': humanActionViewSchema,
  'POST /api/human-actions/:id/answers': resumeResultSchema,
  'GET /api/invitations': invitationViewsSchema,
  'POST /api/invitations': createdInvitationViewSchema,
  'GET /api/invitations/:id/link': invitationLinkViewSchema,
  'POST /api/invitations/lookup': invitationOfferViewSchema,
  'POST /api/invitations/join': acceptedInvitationViewSchema,
  'POST /api/invitations/accept': acceptedInvitationViewSchema,
  'POST /api/registrations/verify': verifiedRegistrationViewSchema,
  'GET /api/me': meViewSchema,
  'GET /api/members': memberViewsSchema,
  'GET /api/members/activity': memberActivityViewsSchema,
  'PATCH /api/members/:id/role': memberViewSchema,
  'GET /api/members/:id/deactivation': deactivationViewSchema,
  'POST /api/members/:id/password-link': passwordLinkViewSchema,
  'GET /api/organization/settings': tenantSettingsViewSchema,
  'PATCH /api/organization/settings': tenantSettingsViewSchema,
  'GET /api/outcomes': outcomesViewSchema,
  'POST /api/password-links/lookup': passwordLinkOfferViewSchema,
  'GET /api/permission-requests': permissionRequestViewsSchema,
  'POST /api/permission-requests/:id/answer': permissionRequestViewSchema,
  'GET /api/plans': planSummaryViewPageSchema,
  'POST /api/plans': planDetailViewSchema,
  'GET /api/plans/epics': planEpicsViewSchema,
  'GET /api/plans/:id': planDetailViewSchema,
  'PATCH /api/plans/:id': planDetailViewSchema,
  'POST /api/plans/:id/messages': planDetailViewSchema,
  'POST /api/plans/:id/tickets': planTicketViewSchema,
  'PATCH /api/plans/:id/tickets/:ticketId': planTicketViewSchema,
  'POST /api/plans/:id/adrs': planAdrViewSchema,
  'PATCH /api/plans/:id/adrs/:adrId': planAdrViewSchema,
  'POST /api/plans/:id/domain-terms': planDomainTermViewSchema,
  'PATCH /api/plans/:id/domain-terms/:termId': planDomainTermViewSchema,
  'GET /api/plans/:id/assignees': planAssigneesViewSchema,
  'GET /api/policies': policyViewSchema,
  'POST /api/policies/rules': policyRuleViewSchema,
  'POST /api/policies/command-secrets': commandSecretViewSchema,
  'GET /api/policies/connectors/:id/tools': connectorToolsViewSchema,
  'GET /api/policies/refusals': policyRefusalsViewSchema,
  'GET /api/project-tickets': projectTicketsViewSchema,
  'GET /api/projects': projectViewsSchema,
  'GET /api/projects/scan': scanViewSchema,
  'GET /api/projects/import': importablePageSchema,
  'POST /api/projects/import': importResultSchema,
  'PUT /api/projects/source': workspaceSettingsSchema,
  'GET /api/projects/:id/branches': branchesViewSchema,
  'PATCH /api/projects/:id': projectViewSchema,
  'POST /api/projects/:id/triage': queuedRunViewSchema,
  'GET /api/prompt-blocks': promptBlockViewsSchema,
  'POST /api/prompt-blocks': promptBlockViewSchema,
  'POST /api/prompt-blocks/:id/duplicate': promptBlockViewSchema,
  'PATCH /api/prompt-blocks/:id': promptBlockViewSchema,
  'GET /api/prompt-revisions/:hash': promptRevisionViewSchema,
  'GET /api/prompts': promptLibraryViewSchema,
  'POST /api/prompts': promptViewSchema,
  'GET /api/prompts/:id': promptViewSchema,
  'PATCH /api/prompts/:id': promptViewSchema,
  'PUT /api/prompts/:id/draft': draftSavedViewSchema,
  'POST /api/prompts/:id/versions': promptVersionViewSchema,
  'GET /api/prompts/:id/versions/:number': promptVersionViewSchema,
  'POST /api/prompts/:id/versions/:number/restore': promptVersionViewSchema,
  'GET /api/runners/mine': myRunnerViewSchema,
  'PUT /api/runners/mine': myRunnerViewSchema,
  'GET /api/runners/pairings/:code': pairingRequestViewSchema,
  'GET /api/runs': runViewPageSchema,
  'GET /api/runs/costs': costTotalsSchema,
  'GET /api/runs/:id': runDetailViewSchema,
  'GET /api/runs/:id/logs': runLogViewsSchema,
  'GET /api/settings': workspaceSettingsSchema,
  'PATCH /api/settings': workspaceSettingsSchema,
  // The two routes in a tenant named apart from their routes of before; every other route in a
  // tenant answers as its route of before (scripts/answers.mjs, doorOf).
  'GET /api/tenants/:tenantId/settings': tenantSettingsViewSchema,
  'PATCH /api/tenants/:tenantId/settings': tenantSettingsViewSchema,
  'GET /api/tenants/:tenantId/workspace': workspaceSettingsSchema,
  'PATCH /api/tenants/:tenantId/workspace': workspaceSettingsSchema,
  'GET /api/teams': teamViewsSchema,
  'POST /api/teams': teamViewSchema,
  'PATCH /api/teams/:id': teamViewSchema,
  'PUT /api/teams/:id/members/:memberId': teamViewSchema,
  'DELETE /api/teams/:id/members/:memberId': teamViewSchema,
  'GET /api/tickets/:id': ticketViewSchema,
  'PATCH /api/tickets/:id': ticketViewSchema,
  'POST /api/tickets/:id/resume': resumeResultSchema,
  'GET /api/triages': triageRunViewPageSchema,
  'GET /api/worktrees': worktreesViewSchema,
} satisfies Record<string, z.ZodType>;
