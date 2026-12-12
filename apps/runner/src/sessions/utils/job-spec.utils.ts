import { Injectable } from '@nestjs/common';
import { BearerUtils } from '../../common/utils/bearer.utils';
import type { McpHttpServer } from '../../protocol/harnesses/harnesses.interface';
import { RUNNER_SERVER, RUNNER_TOOLS, WORKFLOW_SERVER } from '../../protocol/runs/runs.constants';
import type { AgentPolicy } from '../../protocol/harnesses/harnesses.types';
import type { RunJob } from '../../protocol/runs/runs.interface';
import { PromptRendererUtils } from './prompt-renderer.utils';
import type { HarnessRunSpec } from '../../harnesses/harnesses.interface';
import type { JobSpecInput } from '../sessions.interface';

// What the harness's adapter is asked to run for a job: its prompt filled with this machine's
// paths, its working area, its sandbox, and its MCP servers — the workflow MCP server through this
// Runner's relay (D94), the Runner's own tools when the session is granted them (D86).
@Injectable()
export class JobSpecUtils {
  constructor(
    private readonly renderer: PromptRendererUtils,
    private readonly bearer: BearerUtils,
  ) {}

  // What the adapter turns into the harness's invocation: the job in its working area, the paths of
  // this machine filled into its prompt, its commands confined when its actor's are, with the
  // workflow MCP server reached by the run token through this Runner's relay (D94), and the Runner's
  // own tools when the session is granted them (D86).
  specOf({
    job,
    area,
    binaryPath,
    sandbox,
    denials,
    filesDir,
    toolsUrl,
    relayUrl,
  }: JobSpecInput): HarnessRunSpec {
    return {
      binaryPath,
      prompt: this.renderer.render({ template: job.prompt, variables: area.paths }).text,
      model: job.model,
      cwd: area.cwd,
      addDirs: area.addDirs,
      policy: job.policy,
      denials,
      clones: area.clones,
      sandbox,
      mcpServers: Object.fromEntries(
        Object.entries(job.secrets.mcpServers).concat(
          [[WORKFLOW_SERVER, this.serverAt(relayUrl(), job)]],
          this.runnerServerOf(job, toolsUrl),
        ),
      ),
      filesDir,
      timeoutMs: job.timeoutMs,
      asksPermissions: this.asksPermissions(job.policy),
      resumeSessionId: job.resumeSessionId ?? undefined,
    };
  }

  // Whether a session asks its member for what its rules do not allow (D154): granted ask_permission
  // of the Runner's server, as every agent is by a control plane since D154; none before it.
  asksPermissions(policy: AgentPolicy): boolean {
    return policy.mcp.some(
      (grant) =>
        grant.server === RUNNER_SERVER &&
        (grant.tools === null || grant.tools.includes(RUNNER_TOOLS.ask)),
    );
  }

  // The Runner's MCP server, reached by the run token, in the configuration of a session granted its
  // tools — every one since D154, granted ask_permission —: none for another.
  private runnerServerOf(job: RunJob, toolsUrl: () => string): [string, McpHttpServer][] {
    const granted = job.policy.mcp.some((grant) => grant.server === RUNNER_SERVER);
    return granted ? [[RUNNER_SERVER, this.serverAt(toolsUrl(), job)]] : [];
  }

  // A server of the Runner's at that address, reached with the session's run token.
  private serverAt(url: string, job: RunJob): McpHttpServer {
    return {
      type: 'http',
      url,
      headers: { Authorization: this.bearer.headerOf(job.secrets.runToken) },
    };
  }
}
