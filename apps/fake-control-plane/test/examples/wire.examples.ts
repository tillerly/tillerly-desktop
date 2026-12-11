import { ACME_IDS, EXAMPLE_PERSON } from '../../src/world/world.constants';
import { ACME_API } from '../support/support.constants';
import type { RouteExample } from '../support/support.interface';

// A secret of the protocol's length no pairing was given.
const UNKNOWN_SECRET = 'x'.repeat(43);

// The examples of the sign-in, the runs' pages, the pairing, the Runner's wire, its notifications and
// the /mcp relay, on a fresh world with the example person signed in and their Runner paired and
// listening; `runId` a run the Runner holds — a job /_control/jobs asked for.
export const wireExamples = (runId: string): RouteExample[] => [
  {
    door: 'POST /api/sign-in',
    path: '/api/sign-in',
    body: { email: EXAMPLE_PERSON.email, password: EXAMPLE_PERSON.password },
    as: 'anyone',
    status: 204,
  },
  {
    door: 'POST /api/me/password',
    path: '/api/me/password',
    body: { current: EXAMPLE_PERSON.password, password: EXAMPLE_PERSON.password },
    status: 204,
  },
  {
    door: 'GET /api/tenants/:tenantId/runs',
    path: `${ACME_API}/runs?actorType=resolver`,
    status: 200,
  },
  { door: 'GET /api/tenants/:tenantId/runs/costs', path: `${ACME_API}/runs/costs`, status: 200 },
  {
    door: 'GET /api/tenants/:tenantId/runs/:id',
    path: `${ACME_API}/runs/${ACME_IDS.triageEnded}`,
    status: 200,
  },
  {
    door: 'GET /api/tenants/:tenantId/runs/:id/logs',
    path: `${ACME_API}/runs/${ACME_IDS.triageEnded}/logs`,
    status: 200,
  },
  { door: 'GET /api/tenants/:tenantId/triages', path: `${ACME_API}/triages`, status: 200 },
  {
    door: 'POST /api/tenants/:tenantId/runs/:id/cancel',
    path: `${ACME_API}/runs/${ACME_IDS.resolverRunning}/cancel`,
    body: {},
    status: 204,
  },
  {
    door: 'DELETE /api/tenants/:tenantId/triages/:id',
    path: `${ACME_API}/triages/${ACME_IDS.triageEnded}`,
    status: 204,
  },
  { door: 'GET /api/runners/mine', path: '/api/runners/mine', status: 200 },
  { door: 'GET /api/runners/pairings/:code', path: '/api/runners/pairings/0000-0000', status: 404 },
  {
    door: 'PUT /api/runners/mine',
    path: '/api/runners/mine',
    body: { code: '0000-0000' },
    status: 404,
  },
  {
    door: 'POST /api/runner/pairings',
    path: '/api/runner/pairings',
    body: { name: 'acme-desktop' },
    as: 'anyone',
    status: 201,
  },
  {
    door: 'POST /api/runner/pairings/claim',
    path: '/api/runner/pairings/claim',
    body: { secret: UNKNOWN_SECRET },
    as: 'anyone',
    status: 401,
  },
  // A second stream of the Runner's, while its first is open: refused.
  { door: 'GET /api/runner/events', path: '/api/runner/events', as: 'runner', status: 409 },
  {
    door: 'GET /api/runner/notifications',
    path: '/api/runner/notifications',
    as: 'runner',
    status: 200,
  },
  {
    door: 'GET /api/runner/notification-mutes',
    path: '/api/runner/notification-mutes',
    as: 'runner',
    status: 200,
  },
  {
    door: 'PUT /api/runner/notification-mutes',
    path: '/api/runner/notification-mutes',
    body: { muted: ['build_failed'] },
    as: 'runner',
    status: 200,
  },
  {
    door: 'POST /api/runner/hello',
    path: '/api/runner/hello',
    body: { harnesses: [], runs: [] },
    as: 'runner',
    status: 204,
  },
  {
    door: 'POST /api/runner/runs/:id/accepted',
    path: `/api/runner/runs/${runId}/accepted`,
    body: {},
    as: 'runner',
    status: 204,
  },
  {
    door: 'POST /api/runner/runs/:id/init',
    path: `/api/runner/runs/${runId}/init`,
    body: { type: 'init', model: 'sonnet', mcpServers: [] },
    as: 'runner',
    status: 204,
  },
  {
    door: 'POST /api/runner/runs/:id/logs',
    path: `/api/runner/runs/${runId}/logs`,
    body: { lines: [{ seq: 2, kind: 'text', message: 'Hello from the Runner' }] },
    as: 'runner',
    status: 204,
  },
  {
    door: 'POST /api/runner/runs/:id/result',
    path: `/api/runner/runs/${runId}/result`,
    body: {
      ended: 'finished',
      result: { type: 'result', isError: false, costUsd: 0.1, permissionDenials: [] },
      failure: null,
      sessionId: 'session-1',
    },
    as: 'runner',
    status: 204,
  },
  // A call relayed with no run token: refused as the API refuses it.
  {
    door: 'POST /mcp',
    path: '/mcp',
    body: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
    as: 'runner',
    status: 401,
  },
  { door: 'GET /mcp', path: '/mcp', as: 'runner', status: 405 },
  { door: 'DELETE /mcp', path: '/mcp', as: 'runner', status: 405 },
];

// The examples that end what the others need — the Runner revoked, the sign-in ended —: run last.
export const LAST_EXAMPLES: readonly RouteExample[] = [
  { door: 'DELETE /api/runners/mine', path: '/api/runners/mine', status: 204 },
  { door: 'DELETE /api/sign-in', path: '/api/sign-in', status: 204 },
];
