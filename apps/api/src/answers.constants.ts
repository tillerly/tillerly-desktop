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
import { notificationMutesSchema } from './notifications/notifications.validators';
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

// What the API answers on each route the dashboard and Tillerly Desktop read (D177, D200): the
// schema of its answer,
// keyed by the route as Nest declares it, `METHOD /api/path/:param` — the doors of
// test/isolation/doors.ts. A refusal answers errorAnswerSchema (common.validators) on any of them;
// a Tillerly Desktop under the minimum, 426 with updateRequiredAnswerSchema (D173,
// desktop-versions/), on any of them too.
// The API's integration tests and the end-to-end tests parse every answer they meet with it, and
// with the table of each published version of Tillerly Desktop once one exists (desktop-v*): the
// table of a version is what that version reads. The control panel's routes are not the dashboard's,
// and stay out (D178).
export const ANSWERS = {
  'GET /api/tenants/:tenantId/actors': actorViewsSchema,
  'PATCH /api/tenants/:tenantId/actors/:id/configuration': actorViewSchema,
  'PUT /api/tenants/:tenantId/actors/:id/slots': actorViewSchema,
  'GET /api/tenants/:tenantId/alerts': alertsSchema,
  'GET /api/tenants/:tenantId/builder-tickets': builderTicketViewsSchema,
  'POST /api/tenants/:tenantId/builder-tickets': builderTicketDetailViewSchema,
  'GET /api/tenants/:tenantId/builder-tickets/:id': builderTicketDetailViewSchema,
  'POST /api/tenants/:tenantId/builder-tickets/:id/qa-done': builderTicketDetailViewSchema,
  'GET /api/tenants/:tenantId/connectors': connectorViewsSchema,
  'POST /api/tenants/:tenantId/connectors': connectorViewSchema,
  'PATCH /api/tenants/:tenantId/connectors/:id': connectorViewSchema,
  'POST /api/tenants/:tenantId/connectors/:id/check': connectorViewSchema,
  'PUT /api/tenants/:tenantId/connectors/:id/credential': connectorViewSchema,
  'PATCH /api/tenants/:tenantId/connectors/:id/credential': connectorViewSchema,
  'DELETE /api/tenants/:tenantId/connectors/:id/credential': connectorViewSchema,
  'GET /api/tenants/:tenantId/harnesses': harnessViewsSchema,
  'POST /api/tenants/:tenantId/harnesses/:id/select': harnessViewSchema,
  'PATCH /api/tenants/:tenantId/harnesses/:id/configuration': harnessViewSchema,
  'GET /api/tenants/:tenantId/harnesses/:id/usage': harnessUsageViewSchema,
  'PUT /api/tenants/:tenantId/harnesses/:id/credential': harnessViewSchema,
  'DELETE /api/tenants/:tenantId/harnesses/:id/credential': harnessViewSchema,
  'PATCH /api/tenants/:tenantId/models/:id': harnessViewSchema,
  'GET /api/tenants/:tenantId/human-actions': humanActionViewPageSchema,
  'POST /api/tenants/:tenantId/human-actions/:id/done': humanActionViewSchema,
  'POST /api/tenants/:tenantId/human-actions/:id/reopen': humanActionViewSchema,
  'POST /api/tenants/:tenantId/human-actions/:id/answers': resumeResultSchema,
  'GET /api/tenants/:tenantId/invitations': invitationViewsSchema,
  'POST /api/tenants/:tenantId/invitations': createdInvitationViewSchema,
  'GET /api/tenants/:tenantId/invitations/:id/link': invitationLinkViewSchema,
  'POST /api/invitations/lookup': invitationOfferViewSchema,
  'POST /api/invitations/join': acceptedInvitationViewSchema,
  'POST /api/invitations/accept': acceptedInvitationViewSchema,
  'POST /api/registrations/verify': verifiedRegistrationViewSchema,
  'GET /api/me': meViewSchema,
  'GET /api/tenants/:tenantId/members': memberViewsSchema,
  'GET /api/tenants/:tenantId/members/activity': memberActivityViewsSchema,
  'PATCH /api/tenants/:tenantId/members/:id/role': memberViewSchema,
  'GET /api/tenants/:tenantId/members/:id/deactivation': deactivationViewSchema,
  'POST /api/tenants/:tenantId/members/:id/password-link': passwordLinkViewSchema,
  'GET /api/tenants/:tenantId/outcomes': outcomesViewSchema,
  'POST /api/password-links/lookup': passwordLinkOfferViewSchema,
  'GET /api/tenants/:tenantId/permission-requests': permissionRequestViewsSchema,
  'POST /api/tenants/:tenantId/permission-requests/:id/answer': permissionRequestViewSchema,
  'GET /api/tenants/:tenantId/plans': planSummaryViewPageSchema,
  'POST /api/tenants/:tenantId/plans': planDetailViewSchema,
  'GET /api/tenants/:tenantId/plans/epics': planEpicsViewSchema,
  'GET /api/tenants/:tenantId/plans/:id': planDetailViewSchema,
  'PATCH /api/tenants/:tenantId/plans/:id': planDetailViewSchema,
  'POST /api/tenants/:tenantId/plans/:id/messages': planDetailViewSchema,
  'POST /api/tenants/:tenantId/plans/:id/tickets': planTicketViewSchema,
  'PATCH /api/tenants/:tenantId/plans/:id/tickets/:ticketId': planTicketViewSchema,
  'POST /api/tenants/:tenantId/plans/:id/adrs': planAdrViewSchema,
  'PATCH /api/tenants/:tenantId/plans/:id/adrs/:adrId': planAdrViewSchema,
  'POST /api/tenants/:tenantId/plans/:id/domain-terms': planDomainTermViewSchema,
  'PATCH /api/tenants/:tenantId/plans/:id/domain-terms/:termId': planDomainTermViewSchema,
  'GET /api/tenants/:tenantId/plans/:id/assignees': planAssigneesViewSchema,
  'GET /api/tenants/:tenantId/policies': policyViewSchema,
  'POST /api/tenants/:tenantId/policies/rules': policyRuleViewSchema,
  'POST /api/tenants/:tenantId/policies/command-secrets': commandSecretViewSchema,
  'GET /api/tenants/:tenantId/policies/connectors/:id/tools': connectorToolsViewSchema,
  'GET /api/tenants/:tenantId/policies/refusals': policyRefusalsViewSchema,
  'GET /api/tenants/:tenantId/project-tickets': projectTicketsViewSchema,
  'GET /api/tenants/:tenantId/projects': projectViewsSchema,
  'GET /api/tenants/:tenantId/projects/scan': scanViewSchema,
  'GET /api/tenants/:tenantId/projects/import': importablePageSchema,
  'POST /api/tenants/:tenantId/projects/import': importResultSchema,
  'PUT /api/tenants/:tenantId/projects/source': workspaceSettingsSchema,
  'GET /api/tenants/:tenantId/projects/:id/branches': branchesViewSchema,
  'PATCH /api/tenants/:tenantId/projects/:id': projectViewSchema,
  'POST /api/tenants/:tenantId/projects/:id/triage': queuedRunViewSchema,
  'GET /api/tenants/:tenantId/prompt-blocks': promptBlockViewsSchema,
  'POST /api/tenants/:tenantId/prompt-blocks': promptBlockViewSchema,
  'POST /api/tenants/:tenantId/prompt-blocks/:id/duplicate': promptBlockViewSchema,
  'PATCH /api/tenants/:tenantId/prompt-blocks/:id': promptBlockViewSchema,
  'GET /api/tenants/:tenantId/prompt-revisions/:hash': promptRevisionViewSchema,
  'GET /api/tenants/:tenantId/prompts': promptLibraryViewSchema,
  'POST /api/tenants/:tenantId/prompts': promptViewSchema,
  'GET /api/tenants/:tenantId/prompts/:id': promptViewSchema,
  'PATCH /api/tenants/:tenantId/prompts/:id': promptViewSchema,
  'PUT /api/tenants/:tenantId/prompts/:id/draft': draftSavedViewSchema,
  'POST /api/tenants/:tenantId/prompts/:id/versions': promptVersionViewSchema,
  'GET /api/tenants/:tenantId/prompts/:id/versions/:number': promptVersionViewSchema,
  'POST /api/tenants/:tenantId/prompts/:id/versions/:number/restore': promptVersionViewSchema,
  'GET /api/runners/mine': myRunnerViewSchema,
  'PUT /api/runners/mine': myRunnerViewSchema,
  'PUT /api/me/pause': myRunnerViewSchema,
  'GET /api/runners/pairings/:code': pairingRequestViewSchema,
  // Tillerly Desktop's mutes of its notifications (D161), read with the Runner's token (D200).
  'GET /api/runner/notification-mutes': notificationMutesSchema,
  'PUT /api/runner/notification-mutes': notificationMutesSchema,
  'GET /api/tenants/:tenantId/runs': runViewPageSchema,
  'GET /api/tenants/:tenantId/runs/costs': costTotalsSchema,
  'GET /api/tenants/:tenantId/runs/:id': runDetailViewSchema,
  'GET /api/tenants/:tenantId/runs/:id/logs': runLogViewsSchema,
  // The tenant's settings and the member's workspace, each by its name under the tenant.
  'GET /api/tenants/:tenantId/settings': tenantSettingsViewSchema,
  'PATCH /api/tenants/:tenantId/settings': tenantSettingsViewSchema,
  'GET /api/tenants/:tenantId/workspace': workspaceSettingsSchema,
  'PATCH /api/tenants/:tenantId/workspace': workspaceSettingsSchema,
  'GET /api/tenants/:tenantId/teams': teamViewsSchema,
  'POST /api/tenants/:tenantId/teams': teamViewSchema,
  'PATCH /api/tenants/:tenantId/teams/:id': teamViewSchema,
  'PUT /api/tenants/:tenantId/teams/:id/members/:memberId': teamViewSchema,
  'DELETE /api/tenants/:tenantId/teams/:id/members/:memberId': teamViewSchema,
  'GET /api/tenants/:tenantId/tickets/:id': ticketViewSchema,
  'PATCH /api/tenants/:tenantId/tickets/:id': ticketViewSchema,
  'POST /api/tenants/:tenantId/tickets/:id/resume': resumeResultSchema,
  'GET /api/tenants/:tenantId/triages': triageRunViewPageSchema,
  'GET /api/tenants/:tenantId/worktrees': worktreesViewSchema,
} satisfies Record<string, z.ZodType>;
