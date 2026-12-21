import { z } from 'zod';
import {
  agentPolicySchema,
  harnessAuthModeSchema,
  harnessInitEventSchema,
  harnessReportSchema,
  harnessResultEventSchema,
  harnessUsageReportSchema,
  mcpHttpServerSchema,
  runnerAskedAtSchema,
} from '../../harnesses/harnesses.validators';
import { REPORT_HARNESSES_MAX } from '../../harnesses/harnesses.constants';
import { worktreeIdSchema } from '../../worktrees/worktrees.validators';
import { checkoutRequestSchema, folderScanSchema } from '../../projects/projects.validators';
import { logKindSchema, runFailureKindSchema } from '../runs.validators';
import { refusedFoldersSchema, sandboxReportSchema } from '../../sandbox/sandbox.validators';
import { memberGrantsSchema } from '../../policies/policies.validators';
import { idSchema } from '../../common/common.validators';
import { workTenantSchema } from '../../tenants/tenants.validators';
import {
  RUNNER_CAPABILITIES_MAX,
  RUNNER_CAPABILITY_MAX,
  RUNNER_LINE_MAX_CHARS,
  RUNNER_LOG_BATCH_LINES,
  RUNNER_EVENTS,
  RUNNER_VERSION_MAX,
  SANDBOX_HOST,
  SANDBOX_HOST_RULE,
} from './remote-runner.constants';

// The job, as the Runner reads it from the stream: everything a run needs, plain data.
export const runJobSchema = z.object({
  runId: idSchema,
  harnessKey: z.string().min(1),
  model: z.string(),
  timeoutMs: z.number().int().positive(),
  prompt: z.string(),
  policy: agentPolicySchema,
  resumeSessionId: z.string().nullable(),
  workspace: checkoutRequestSchema,
  unreachableHosts: z.array(z.string().regex(SANDBOX_HOST, SANDBOX_HOST_RULE)),
  // What its member's Policy grants its agent beyond the code's permissions (D153); none from an API
  // before it.
  memberPolicy: memberGrantsSchema.default({ commands: [], destinations: [], secrets: [] }),
  secrets: z.object({
    harnessApiKey: z.string().nullable(),
    mcpServers: z.record(z.string(), mcpHttpServerSchema),
    runToken: z.string().min(1),
  }),
  logSeq: z.number().int().min(0),
  // Whose work it is (D175): the Runner shows it in its logs, its sessions and the app; none from
  // an older API.
  tenant: workTenantSchema.nullable().default(null),
});

export const runnerCancelEventSchema = z.object({ runId: idSchema });

// A check, usage, scan or worktrees event: what a page asked of the Runner, and when, by the API's
// clock — its answer carries the time back —, and the tenant whose page asked it (D175): a scan and
// a worktrees' listing are reported with it. Absent from an older API: null.
export const runnerAskEventSchema = z.object({
  askedAt: z.iso.datetime(),
  tenantId: idSchema.nullable().default(null),
});

// A deletion of a worktree the Runner listed: the ask, and the worktree by its id.
export const runnerRemoveWorktreeEventSchema = runnerAskEventSchema.extend({
  worktree: worktreeIdSchema,
});

export const runnerEventTypeSchema = z.enum([
  RUNNER_EVENTS.job,
  RUNNER_EVENTS.cancel,
  RUNNER_EVENTS.check,
  RUNNER_EVENTS.usage,
  RUNNER_EVENTS.scan,
  RUNNER_EVENTS.worktrees,
  RUNNER_EVENTS.removeWorktree,
  RUNNER_EVENTS.permissionAnswered,
]);

// A run the Runner holds, with the run token the API issued for it.
export const reportedRunSchema = z.object({
  runId: idSchema,
  // 32 random bytes in base64url: never an empty or short string, which would open the MCP server.
  runToken: z.string().min(32),
});

// A mechanism a Runner says it has, which a feature of the API may need (D137): a name the API knows,
// or one of a later Runner's the API does not, and ignores.
export const runnerCapabilitySchema = z.string().trim().min(1).max(RUNNER_CAPABILITY_MAX);

// POST /api/runner/hello, once per stream: its last report of the harnesses on its machine, the
// runs it still holds, the version of the channel it speaks and of its package (D117), and its
// capabilities (D137). A Runner older than 8f-1 sends neither version: version 0, and no package
// version; one before D137 sends no capability: none. A Runner of D136 also sends a minor, which is
// not read.
export const runnerHelloBodySchema = z.object({
  harnesses: z.array(harnessReportSchema).max(REPORT_HARNESSES_MAX),
  runs: z.array(reportedRunSchema),
  protocolVersion: z.number().int().min(0).default(0),
  version: z.string().trim().min(1).max(RUNNER_VERSION_MAX).nullable().default(null),
  capabilities: z.array(runnerCapabilitySchema).max(RUNNER_CAPABILITIES_MAX).default([]),
});

// The first thing a Runner reads of a job: which run it is, so that a job it cannot read further is
// still refused by its run (D137).
// A run of another shape is no run of this Runner's: the event is logged as unread (D176).
export const runJobIdSchema = z.object({ runId: idSchema });

// POST /api/runner/harnesses: a report of the harnesses on its machine, after each hello, every 5
// minutes and when the dashboard asks (a check event), with the last ask it had heard when it
// started (null: none since it started).
export const runnerHarnessesBodySchema = z.object({
  harnesses: z.array(harnessReportSchema).max(REPORT_HARNESSES_MAX),
  askedAt: runnerAskedAtSchema,
});

// POST /api/runner/usage: what it read of the plan usage of a harness's account, every 5 minutes and
// when the dashboard asks (a usage event).
export const runnerUsageBodySchema = harnessUsageReportSchema;

// POST /api/runner/scan: what it found in its person's folder when a tenant's page asked (a scan
// event), the ask it answers, and that tenant (D175): a scan asked in Acme records Acme's projects
// alone. Null from an older Runner: the tenant of the ask it answers.
export const runnerScanBodySchema = z.object({
  askedAt: runnerAskedAtSchema,
  tenantId: idSchema.nullable().default(null),
  scan: folderScanSchema,
});

// A line of a run's log, numbered as the run's log stores it.
export const runLogLineSchema = z.object({
  seq: z.number().int().min(1),
  kind: logKindSchema,
  message: z.string().max(RUNNER_LINE_MAX_CHARS),
  nested: z.boolean().optional(),
  detail: z.string().optional(),
});

// POST /api/runner/runs/:id/logs: lines of a run, in order.
export const runnerLogsBodySchema = z.object({
  lines: z.array(runLogLineSchema).min(1).max(RUNNER_LOG_BATCH_LINES),
});

// POST /api/runner/runs/:id/init: the harness started its session.
export const runnerInitBodySchema = harnessInitEventSchema;

// POST /api/runner/runs/:id/result: how the job ended — the harness ran (its result, the failure the
// Runner decided, its conversation, its sandbox), or the job could not be started (why).
export const runnerResultBodySchema = z.discriminatedUnion('ended', [
  z.object({
    ended: z.literal('finished'),
    result: harnessResultEventSchema.nullable(),
    failure: z.string().nullable(),
    // Its kind (D159, by addition: a Runner older than it sends none; one the API does not know yet is
    // read as other).
    failureKind: runFailureKindSchema.nullable().default(null).catch('other'),
    sessionId: z.string().nullable(),
    // Its sandbox and where its commands went (D133); a Runner older than this report sends none.
    sandbox: sandboxReportSchema.nullable().default(null),
    refusedFolders: refusedFoldersSchema,
  }),
  z.object({
    ended: z.literal('not_started'),
    reason: z.string(),
    refusedFolders: refusedFoldersSchema,
  }),
]);

// GET /api/runner/configuration: what the Runner of the local edition reads of the API's settings.
export const runnerConfigurationSchema = z.object({
  // The repositories folder of the Projects page, where the Runner finds the clones by git remote.
  repositoriesFolder: z.string().nullable(),
  // The folders of the member's projects with a clone, which a scan tells are in that folder or not.
  projectPaths: z.array(z.string()),
  // The path of each harness's CLI set on the Harness page (null: the Runner detects it), and its
  // login, which the Runner checks it with.
  harnesses: z.array(
    z.object({
      key: z.string(),
      binaryPath: z.string().nullable(),
      authMode: harnessAuthModeSchema,
    }),
  ),
});

// The { code, message } of a refusal of the API, as the Runner reads it.
export const runnerRefusalSchema = z.object({ code: z.string(), message: z.string() });
