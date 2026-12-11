import { createHash } from 'node:crypto';
import { ACME_CODE_HOST, ACME_JIRA } from '../../src/connectors/connectors.constants';
import { EXAMPLE_CLI_PATH, EXAMPLE_CLI_VERSION } from '../../src/harnesses/harnesses.constants';
import { EXAMPLE_COMMAND_SECRET, EXAMPLE_RULE } from '../../src/policies/policies.constants';
import { EXAMPLE_REPOS_ROOT } from '../../src/projects/projects.constants';
import {
  ACME_BLOCK,
  BUILTIN_BLOCKS,
  EXAMPLE_DEFAULTS,
  EXAMPLE_PROMPT,
} from '../../src/prompts/prompts.constants';
import { ACME_WORKTREES } from '../../src/worktrees/worktrees.constants';
import { ACME_IDS, ACME_REPOSITORIES, ACME_TENANT } from '../../src/world/world.constants';
import { ACME_API } from '../support/support.constants';
import type { RouteExample } from '../support/support.interface';

const STOREFRONT = `${ACME_API}/projects/${ACME_IDS.storefront}`;
const JIRA = `${ACME_API}/connectors/${ACME_JIRA.id}`;
const HARNESS = `${ACME_API}/harnesses/${ACME_IDS.harness}`;
const PROMPT = `${ACME_API}/prompts/${EXAMPLE_PROMPT.id}`;
const STOREFRONT_CLONE = `${EXAMPLE_REPOS_ROOT}/storefront`;
const OK = 200;
const CREATED = 201;
const NONE = 204;
// What a page asks of the Runner answers 202 while the person's Runner is connected — 409
// RUNNER_OFFLINE without one: the test of every route pairs one first.
const ASKED = 202;
const AT = '2026-12-01T10:00:00.000Z';

// Every route of the projects' pages, the person's machine and the Runner's reports behind them, in an
// order a fresh world takes them in: reads, writes, the Runner's reports, deletions last.
export const PROJECTS_EXAMPLES: RouteExample[] = [
  {
    door: 'GET /api/tenants/:tenantId/workspace',
    path: `/api/tenants/${ACME_TENANT.id}/workspace`,
    status: OK,
  },
  {
    door: 'PATCH /api/tenants/:tenantId/workspace',
    path: `/api/tenants/${ACME_TENANT.id}/workspace`,
    body: { reposRoot: EXAMPLE_REPOS_ROOT },
    status: OK,
  },
  { door: 'GET /api/tenants/:tenantId/projects', path: `${ACME_API}/projects`, status: OK },
  {
    door: 'GET /api/tenants/:tenantId/projects/scan',
    path: `${ACME_API}/projects/scan`,
    status: OK,
  },
  {
    door: 'POST /api/tenants/:tenantId/projects/scan',
    path: `${ACME_API}/projects/scan`,
    body: {},
    status: ASKED,
  },
  {
    door: 'GET /api/tenants/:tenantId/projects/import',
    path: `${ACME_API}/projects/import?query=acme`,
    status: OK,
  },
  {
    door: 'POST /api/tenants/:tenantId/projects/import',
    path: `${ACME_API}/projects/import`,
    body: { codeHost: ACME_CODE_HOST.key, repositories: ['acme/payments-api'] },
    status: CREATED,
  },
  {
    door: 'PUT /api/tenants/:tenantId/projects/source',
    path: `${ACME_API}/projects/source`,
    body: { source: 'folder' },
    status: OK,
  },
  {
    door: 'GET /api/tenants/:tenantId/projects/:id/branches',
    path: `${STOREFRONT}/branches?query=main`,
    status: OK,
  },
  {
    door: 'PATCH /api/tenants/:tenantId/projects/:id',
    path: STOREFRONT,
    body: {
      enabled: true,
      chosenBaseBranch: 'develop',
      connectors: { tickets: { connectorId: ACME_JIRA.id, projectKey: 'ACME', label: null } },
      triage: { everyHours: 12 },
    },
    status: OK,
  },
  {
    door: 'POST /api/tenants/:tenantId/projects/:id/triage',
    path: `${STOREFRONT}/triage`,
    body: {},
    status: CREATED,
  },
  { door: 'GET /api/tenants/:tenantId/connectors', path: `${ACME_API}/connectors`, status: OK },
  {
    door: 'POST /api/tenants/:tenantId/connectors',
    path: `${ACME_API}/connectors`,
    body: {
      key: 'acme-docs',
      name: 'Acme docs',
      url: 'https://docs.acme.example.com/mcp',
      authScheme: 'bearer',
    },
    status: CREATED,
  },
  {
    door: 'PATCH /api/tenants/:tenantId/connectors/:id',
    path: JIRA,
    body: { name: 'Acme Jira' },
    status: OK,
  },
  {
    door: 'POST /api/tenants/:tenantId/connectors/:id/check',
    path: `${JIRA}/check`,
    body: {},
    status: CREATED,
  },
  {
    door: 'PUT /api/tenants/:tenantId/connectors/:id/credential',
    path: `${JIRA}/credential`,
    body: { label: 'New Jira token', token: 'an-example-token-9f3c' },
    status: OK,
  },
  {
    door: 'PATCH /api/tenants/:tenantId/connectors/:id/credential',
    path: `${JIRA}/credential`,
    body: { label: 'Renamed Jira token' },
    status: OK,
  },
  { door: 'GET /api/tenants/:tenantId/harnesses', path: `${ACME_API}/harnesses`, status: OK },
  {
    door: 'POST /api/tenants/:tenantId/harnesses/:id/select',
    path: `${HARNESS}/select`,
    body: {},
    status: CREATED,
  },
  {
    door: 'PATCH /api/tenants/:tenantId/harnesses/:id/configuration',
    path: `${HARNESS}/configuration`,
    body: { binaryPath: EXAMPLE_CLI_PATH, authMode: 'account' },
    status: OK,
  },
  {
    door: 'POST /api/tenants/:tenantId/harnesses/:id/check',
    path: `${HARNESS}/check`,
    body: {},
    status: ASKED,
  },
  { door: 'GET /api/tenants/:tenantId/harnesses/:id/usage', path: `${HARNESS}/usage`, status: OK },
  {
    door: 'POST /api/tenants/:tenantId/harnesses/:id/usage/refresh',
    path: `${HARNESS}/usage/refresh`,
    body: {},
    status: ASKED,
  },
  {
    door: 'PUT /api/tenants/:tenantId/harnesses/:id/credential',
    path: `${HARNESS}/credential`,
    body: { label: 'Acme API key', apiKey: 'an-example-key-4b2e' },
    status: OK,
  },
  {
    door: 'DELETE /api/tenants/:tenantId/harnesses/:id/credential',
    path: `${HARNESS}/credential`,
    status: OK,
  },
  {
    door: 'PATCH /api/tenants/:tenantId/models/:id',
    path: `${ACME_API}/models/model-claude-opus-5-5`,
    body: { enabled: false },
    status: OK,
  },
  { door: 'GET /api/tenants/:tenantId/policies', path: `${ACME_API}/policies`, status: OK },
  {
    door: 'POST /api/tenants/:tenantId/policies/rules',
    path: `${ACME_API}/policies/rules`,
    body: { kind: 'command', command: 'npm run lint', agents: ['resolver'] },
    status: CREATED,
  },
  {
    door: 'POST /api/tenants/:tenantId/policies/command-secrets',
    path: `${ACME_API}/policies/command-secrets`,
    body: { variable: 'ACME_TOKEN', command: 'op read op://acme/api/token', agents: ['resolver'] },
    status: CREATED,
  },
  {
    door: 'GET /api/tenants/:tenantId/policies/connectors/:id/tools',
    path: `${ACME_API}/policies/connectors/${ACME_JIRA.id}/tools`,
    status: OK,
  },
  {
    door: 'GET /api/tenants/:tenantId/policies/refusals',
    path: `${ACME_API}/policies/refusals?agent=resolver`,
    status: OK,
  },
  { door: 'GET /api/tenants/:tenantId/prompts', path: `${ACME_API}/prompts`, status: OK },
  {
    door: 'POST /api/tenants/:tenantId/prompts',
    path: `${ACME_API}/prompts`,
    body: { actorType: 'planner', name: 'Short plans', from: { kind: 'default' } },
    status: CREATED,
  },
  { door: 'GET /api/tenants/:tenantId/prompts/:id', path: PROMPT, status: OK },
  {
    door: 'PATCH /api/tenants/:tenantId/prompts/:id',
    path: PROMPT,
    body: { name: 'Careful one' },
    status: OK,
  },
  {
    door: 'PUT /api/tenants/:tenantId/prompts/:id/draft',
    path: `${PROMPT}/draft`,
    body: { text: 'Read the ticket twice.', expectedUpdatedAt: AT },
    status: OK,
  },
  {
    door: 'POST /api/tenants/:tenantId/prompts/:id/versions',
    path: `${PROMPT}/versions`,
    body: { description: 'Shorter' },
    status: CREATED,
  },
  {
    door: 'GET /api/tenants/:tenantId/prompts/:id/versions/:number',
    path: `${PROMPT}/versions/1`,
    status: OK,
  },
  {
    door: 'POST /api/tenants/:tenantId/prompts/:id/versions/:number/restore',
    path: `${PROMPT}/versions/1/restore`,
    body: {},
    status: CREATED,
  },
  {
    door: 'PUT /api/tenants/:tenantId/prompts/active/:actorType',
    path: `${ACME_API}/prompts/active/resolver`,
    body: { versionId: EXAMPLE_PROMPT.versionId },
    status: NONE,
  },
  {
    door: 'GET /api/tenants/:tenantId/prompt-revisions/:hash',
    path: `${ACME_API}/prompt-revisions/${createHash('sha256').update(EXAMPLE_DEFAULTS.resolver.instructions).digest('hex')}`,
    status: OK,
  },
  {
    door: 'GET /api/tenants/:tenantId/prompt-blocks',
    path: `${ACME_API}/prompt-blocks?actor=resolver`,
    status: OK,
  },
  {
    door: 'POST /api/tenants/:tenantId/prompt-blocks',
    path: `${ACME_API}/prompt-blocks`,
    body: { name: 'Logs first', actors: ['triage'], text: 'Read the logs before the code.' },
    status: CREATED,
  },
  {
    door: 'POST /api/tenants/:tenantId/prompt-blocks/:id/duplicate',
    path: `${ACME_API}/prompt-blocks/${BUILTIN_BLOCKS[0]?.id ?? ''}/duplicate`,
    body: { origin: 'builtin' },
    status: CREATED,
  },
  {
    door: 'PATCH /api/tenants/:tenantId/prompt-blocks/:id',
    path: `${ACME_API}/prompt-blocks/${ACME_BLOCK.id}`,
    body: { name: 'Acme style guide', description: null },
    status: OK,
  },
  { door: 'GET /api/tenants/:tenantId/worktrees', path: `${ACME_API}/worktrees`, status: OK },
  {
    door: 'POST /api/tenants/:tenantId/worktrees/refresh',
    path: `${ACME_API}/worktrees/refresh`,
    body: {},
    status: ASKED,
  },
  {
    door: 'GET /api/runner/configuration',
    path: '/api/runner/configuration',
    as: 'runner',
    status: OK,
  },
  {
    door: 'POST /api/runner/scan',
    path: '/api/runner/scan',
    as: 'runner',
    body: {
      askedAt: null,
      scan: {
        outcome: 'listed',
        root: EXAMPLE_REPOS_ROOT,
        repositories: [
          {
            name: 'storefront',
            path: STOREFRONT_CLONE,
            remoteUrl: `git@github.com:${ACME_REPOSITORIES.storefront}.git`,
            baseBranch: 'main',
          },
          { name: 'notes', path: `${EXAMPLE_REPOS_ROOT}/notes`, remoteUrl: null, baseBranch: null },
        ],
        inFolder: [STOREFRONT_CLONE],
      },
    },
    status: NONE,
  },
  {
    door: 'POST /api/runner/harnesses',
    path: '/api/runner/harnesses',
    as: 'runner',
    body: {
      askedAt: null,
      harnesses: [
        {
          key: 'claude',
          binaryPath: EXAMPLE_CLI_PATH,
          version: EXAMPLE_CLI_VERSION,
          ok: true,
          message: 'Logged in',
          servers: null,
          checkedAt: AT,
        },
      ],
    },
    status: NONE,
  },
  {
    door: 'POST /api/runner/usage',
    path: '/api/runner/usage',
    as: 'runner',
    body: {
      key: 'claude',
      askedAt: null,
      reading: {
        outcome: 'ok',
        windows: [{ label: 'Current session', percent: 40, resets: 'in 2 hours' }],
        details: null,
      },
    },
    status: NONE,
  },
  {
    door: 'POST /api/runner/worktrees',
    path: '/api/runner/worktrees',
    as: 'runner',
    body: {
      askedAt: null,
      worktrees: [
        {
          id: ACME_WORKTREES[0]?.id ?? '',
          layout: 'tickets',
          path: `${EXAMPLE_REPOS_ROOT}/.tillerly-worktrees/ACME-101/storefront`,
          folder: 'ACME-101',
          slot: null,
          clone: STOREFRONT_CLONE,
          repository: 'storefront',
          remoteUrl: null,
          branch: 'feature/ACME-101-checkout-retry',
          changedAt: AT,
          uncommitted: false,
          notPushed: 0,
          unread: null,
        },
      ],
      failure: null,
      removal: null,
    },
    status: NONE,
  },
  {
    door: 'DELETE /api/tenants/:tenantId/worktrees/:id',
    path: `${ACME_API}/worktrees/${ACME_WORKTREES[0]?.id ?? ''}`,
    status: ASKED,
  },
  {
    door: 'DELETE /api/tenants/:tenantId/prompts/active/:actorType',
    path: `${ACME_API}/prompts/active/resolver`,
    status: NONE,
  },
  { door: 'DELETE /api/tenants/:tenantId/prompts/:id', path: PROMPT, status: NONE },
  {
    door: 'DELETE /api/tenants/:tenantId/prompt-blocks/:id',
    path: `${ACME_API}/prompt-blocks/${ACME_BLOCK.id}`,
    status: NONE,
  },
  {
    door: 'DELETE /api/tenants/:tenantId/policies/rules/:id',
    path: `${ACME_API}/policies/rules/${EXAMPLE_RULE.id}`,
    status: NONE,
  },
  {
    door: 'DELETE /api/tenants/:tenantId/policies/command-secrets/:id',
    path: `${ACME_API}/policies/command-secrets/${EXAMPLE_COMMAND_SECRET.id}`,
    status: NONE,
  },
  {
    door: 'DELETE /api/tenants/:tenantId/connectors/:id/credential',
    path: `${JIRA}/credential`,
    status: OK,
  },
  {
    door: 'DELETE /api/tenants/:tenantId/connectors/:id',
    path: `${ACME_API}/connectors/${ACME_CODE_HOST.id}`,
    status: NONE,
  },
];
