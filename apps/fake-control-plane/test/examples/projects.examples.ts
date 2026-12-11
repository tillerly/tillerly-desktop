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
import type { RouteExample } from '../support/support.interface';

const STOREFRONT = `/api/projects/${ACME_IDS.storefront}`;
const JIRA = `/api/connectors/${ACME_JIRA.id}`;
const HARNESS = `/api/harnesses/${ACME_IDS.harness}`;
const PROMPT = `/api/prompts/${EXAMPLE_PROMPT.id}`;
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
  { door: 'GET /api/settings', path: '/api/settings', status: OK },
  {
    door: 'PATCH /api/settings',
    path: '/api/settings',
    body: { reposRoot: EXAMPLE_REPOS_ROOT },
    status: OK,
  },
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
  { door: 'GET /api/projects', path: '/api/projects', status: OK },
  { door: 'GET /api/projects/scan', path: '/api/projects/scan', status: OK },
  { door: 'POST /api/projects/scan', path: '/api/projects/scan', body: {}, status: ASKED },
  { door: 'GET /api/projects/import', path: '/api/projects/import?query=acme', status: OK },
  {
    door: 'POST /api/projects/import',
    path: '/api/projects/import',
    body: { codeHost: ACME_CODE_HOST.key, repositories: ['acme/payments-api'] },
    status: CREATED,
  },
  {
    door: 'PUT /api/projects/source',
    path: '/api/projects/source',
    body: { source: 'folder' },
    status: OK,
  },
  {
    door: 'GET /api/projects/:id/branches',
    path: `${STOREFRONT}/branches?query=main`,
    status: OK,
  },
  {
    door: 'PATCH /api/projects/:id',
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
    door: 'POST /api/projects/:id/triage',
    path: `${STOREFRONT}/triage`,
    body: {},
    status: CREATED,
  },
  { door: 'GET /api/connectors', path: '/api/connectors', status: OK },
  {
    door: 'POST /api/connectors',
    path: '/api/connectors',
    body: {
      key: 'acme-docs',
      name: 'Acme docs',
      url: 'https://docs.acme.example.com/mcp',
      authScheme: 'bearer',
    },
    status: CREATED,
  },
  { door: 'PATCH /api/connectors/:id', path: JIRA, body: { name: 'Acme Jira' }, status: OK },
  { door: 'POST /api/connectors/:id/check', path: `${JIRA}/check`, body: {}, status: CREATED },
  {
    door: 'PUT /api/connectors/:id/credential',
    path: `${JIRA}/credential`,
    body: { label: 'New Jira token', token: 'an-example-token-9f3c' },
    status: OK,
  },
  {
    door: 'PATCH /api/connectors/:id/credential',
    path: `${JIRA}/credential`,
    body: { label: 'Renamed Jira token' },
    status: OK,
  },
  { door: 'GET /api/harnesses', path: '/api/harnesses', status: OK },
  { door: 'POST /api/harnesses/:id/select', path: `${HARNESS}/select`, body: {}, status: CREATED },
  {
    door: 'PATCH /api/harnesses/:id/configuration',
    path: `${HARNESS}/configuration`,
    body: { binaryPath: EXAMPLE_CLI_PATH, authMode: 'account' },
    status: OK,
  },
  { door: 'POST /api/harnesses/:id/check', path: `${HARNESS}/check`, body: {}, status: ASKED },
  { door: 'GET /api/harnesses/:id/usage', path: `${HARNESS}/usage`, status: OK },
  {
    door: 'POST /api/harnesses/:id/usage/refresh',
    path: `${HARNESS}/usage/refresh`,
    body: {},
    status: ASKED,
  },
  {
    door: 'PUT /api/harnesses/:id/credential',
    path: `${HARNESS}/credential`,
    body: { label: 'Acme API key', apiKey: 'an-example-key-4b2e' },
    status: OK,
  },
  {
    door: 'DELETE /api/harnesses/:id/credential',
    path: `${HARNESS}/credential`,
    status: OK,
  },
  {
    door: 'PATCH /api/models/:id',
    path: '/api/models/model-claude-opus-5-5',
    body: { enabled: false },
    status: OK,
  },
  { door: 'GET /api/policies', path: '/api/policies', status: OK },
  {
    door: 'POST /api/policies/rules',
    path: '/api/policies/rules',
    body: { kind: 'command', command: 'npm run lint', agents: ['resolver'] },
    status: CREATED,
  },
  {
    door: 'POST /api/policies/command-secrets',
    path: '/api/policies/command-secrets',
    body: { variable: 'ACME_TOKEN', command: 'op read op://acme/api/token', agents: ['resolver'] },
    status: CREATED,
  },
  {
    door: 'GET /api/policies/connectors/:id/tools',
    path: `/api/policies/connectors/${ACME_JIRA.id}/tools`,
    status: OK,
  },
  {
    door: 'GET /api/policies/refusals',
    path: '/api/policies/refusals?agent=resolver',
    status: OK,
  },
  { door: 'GET /api/prompts', path: '/api/prompts', status: OK },
  {
    door: 'POST /api/prompts',
    path: '/api/prompts',
    body: { actorType: 'planner', name: 'Short plans', from: { kind: 'default' } },
    status: CREATED,
  },
  { door: 'GET /api/prompts/:id', path: PROMPT, status: OK },
  { door: 'PATCH /api/prompts/:id', path: PROMPT, body: { name: 'Careful one' }, status: OK },
  {
    door: 'PUT /api/prompts/:id/draft',
    path: `${PROMPT}/draft`,
    body: { text: 'Read the ticket twice.', expectedUpdatedAt: AT },
    status: OK,
  },
  {
    door: 'POST /api/prompts/:id/versions',
    path: `${PROMPT}/versions`,
    body: { description: 'Shorter' },
    status: CREATED,
  },
  { door: 'GET /api/prompts/:id/versions/:number', path: `${PROMPT}/versions/1`, status: OK },
  {
    door: 'POST /api/prompts/:id/versions/:number/restore',
    path: `${PROMPT}/versions/1/restore`,
    body: {},
    status: CREATED,
  },
  {
    door: 'PUT /api/prompts/active/:actorType',
    path: '/api/prompts/active/resolver',
    body: { versionId: EXAMPLE_PROMPT.versionId },
    status: NONE,
  },
  {
    door: 'GET /api/prompt-revisions/:hash',
    path: `/api/prompt-revisions/${createHash('sha256').update(EXAMPLE_DEFAULTS.resolver.instructions).digest('hex')}`,
    status: OK,
  },
  { door: 'GET /api/prompt-blocks', path: '/api/prompt-blocks?actor=resolver', status: OK },
  {
    door: 'POST /api/prompt-blocks',
    path: '/api/prompt-blocks',
    body: { name: 'Logs first', actors: ['triage'], text: 'Read the logs before the code.' },
    status: CREATED,
  },
  {
    door: 'POST /api/prompt-blocks/:id/duplicate',
    path: `/api/prompt-blocks/${BUILTIN_BLOCKS[0]?.id ?? ''}/duplicate`,
    body: { origin: 'builtin' },
    status: CREATED,
  },
  {
    door: 'PATCH /api/prompt-blocks/:id',
    path: `/api/prompt-blocks/${ACME_BLOCK.id}`,
    body: { name: 'Acme style guide', description: null },
    status: OK,
  },
  { door: 'GET /api/worktrees', path: '/api/worktrees', status: OK },
  { door: 'POST /api/worktrees/refresh', path: '/api/worktrees/refresh', body: {}, status: ASKED },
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
    door: 'DELETE /api/worktrees/:id',
    path: `/api/worktrees/${ACME_WORKTREES[0]?.id ?? ''}`,
    status: ASKED,
  },
  {
    door: 'DELETE /api/prompts/active/:actorType',
    path: '/api/prompts/active/resolver',
    status: NONE,
  },
  { door: 'DELETE /api/prompts/:id', path: PROMPT, status: NONE },
  {
    door: 'DELETE /api/prompt-blocks/:id',
    path: `/api/prompt-blocks/${ACME_BLOCK.id}`,
    status: NONE,
  },
  {
    door: 'DELETE /api/policies/rules/:id',
    path: `/api/policies/rules/${EXAMPLE_RULE.id}`,
    status: NONE,
  },
  {
    door: 'DELETE /api/policies/command-secrets/:id',
    path: `/api/policies/command-secrets/${EXAMPLE_COMMAND_SECRET.id}`,
    status: NONE,
  },
  { door: 'DELETE /api/connectors/:id/credential', path: `${JIRA}/credential`, status: OK },
  {
    door: 'DELETE /api/connectors/:id',
    path: `/api/connectors/${ACME_CODE_HOST.id}`,
    status: NONE,
  },
];
