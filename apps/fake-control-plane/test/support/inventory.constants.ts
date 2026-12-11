// The routes of the fake outside the table of answers (GQ: what follows without a question), listed by
// hand, each group with why it is not a row of ANSWERS: the inventory (inventory.spec.ts) fails on a
// handler in neither, and on one of these with no handler.

// The sign-in, which answers 204 and a cookie or the desktop's token.
const SIGN_IN = ['POST /api/sign-in', 'DELETE /api/sign-in', 'POST /api/me/password'];

// What the dashboard asks and is answered nothing (204), or accepted whatever it sent (202).
const NO_BODY = [
  'POST /api/runs/:id/cancel',
  'DELETE /api/triages/:id',
  'DELETE /api/runners/mine',
  'POST /api/members/:id/deactivate',
  'DELETE /api/invitations/:id',
  'POST /api/registrations',
  'POST /api/password-links/use',
  'POST /api/password-resets',
  'POST /api/password-resets/use',
  'POST /api/projects/scan',
  'DELETE /api/connectors/:id',
  'POST /api/harnesses/:id/check',
  'POST /api/harnesses/:id/usage/refresh',
  'DELETE /api/policies/rules/:id',
  'DELETE /api/policies/command-secrets/:id',
  'PUT /api/prompts/active/:actorType',
  'DELETE /api/prompts/active/:actorType',
  'DELETE /api/prompts/:id',
  'DELETE /api/prompt-blocks/:id',
  'POST /api/worktrees/refresh',
  'DELETE /api/worktrees/:id',
  'DELETE /api/plans/:id',
  'DELETE /api/plans/:id/tickets/:ticketId',
  'DELETE /api/plans/:id/adrs/:adrId',
  'DELETE /api/plans/:id/domain-terms/:termId',
  'POST /api/plans/:id/publish',
  'POST /api/plans/:id/implement',
  'POST /api/plans/:id/tickets/:ticketId/implement',
  'POST /api/plans/:id/reassign',
  'DELETE /api/builder-tickets/:id',
  'DELETE /api/tickets/:id',
];

// The dashboard's JSON the table does not name: the health of the service, and the tickets' list the
// dashboard reads no more.
const JSON_OUTSIDE = ['GET /api/health', 'GET /api/tickets'];

// The Runner's wire (RUNNER_ROUTES, D75, D158, D161): its pairing, its streams, its hello and reports,
// its configuration, what it read of its machine, its notifications' mutes.
const RUNNER_WIRE = [
  'POST /api/runner/pairings',
  'POST /api/runner/pairings/claim',
  'GET /api/runner/events',
  'POST /api/runner/hello',
  'GET /api/runner/configuration',
  'POST /api/runner/harnesses',
  'POST /api/runner/usage',
  'POST /api/runner/scan',
  'POST /api/runner/worktrees',
  'POST /api/runner/runs/:id/accepted',
  'POST /api/runner/runs/:id/logs',
  'POST /api/runner/runs/:id/init',
  'POST /api/runner/runs/:id/result',
  'POST /api/runner/runs/:id/permission-requests',
  'GET /api/runner/notifications',
  'GET /api/runner/notification-mutes',
  'PUT /api/runner/notification-mutes',
];

// The /mcp relay of the sessions' calls (D94): JSON-RPC, not the dashboard's.
const MCP_RELAY = ['POST /mcp', 'GET /mcp', 'DELETE /mcp'];

export const OUTSIDE_ANSWERS: readonly string[] = SIGN_IN.concat(
  NO_BODY,
  JSON_OUTSIDE,
  RUNNER_WIRE,
  MCP_RELAY,
);

// The fake's own control, which no API has (/_control, as the fake vendors').
export const CONTROL_ROUTES: readonly string[] = [
  'POST /_control/reset',
  'POST /_control/jobs',
  'POST /_control/desktop-minimum',
];
