import {
  type BeforeApplicationShutdown,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { assertFound } from '../common/assert';
import { ErrorUtils } from '../common/utils/error.utils';
import { ToolResultUtils } from '../common/utils/tool-result.utils';
import { RUNNER_TOOLS } from '../protocol/runs/runs.constants';
import {
  MAX_BODY_BYTES,
  RELAY_PATH,
  RELAY_TIMEOUT_MS,
  RELAY_UNREACHABLE,
  RELAYED_HEADERS,
  RUNNER_SERVER_INFO,
  TOOLS_BAD_REQUEST,
  TOOLS_PATH,
  TOOLS_UNKNOWN_TOKEN,
} from './ticket-tools.constants';
import { ToolsServerNotStarted } from './ticket-tools.errors';
import type { RunningSession, ServedCall, ToolsRefusal } from './ticket-tools.interface';
import { ticketToolShape } from './ticket-tools.validators';
import { RunningSessionsService } from './running-sessions.service';
import { ToolsAccessUtils } from './utils/tools-access.utils';
import { TicketToolsService } from './ticket-tools.service';
import { BearerUtils } from '../common/utils/bearer.utils';
import { LOCAL_HOST } from '../config/config.constants';
import { ControlPlane } from '../control-plane/control-plane.port';
import { permissionPromptCallSchema } from '../harnesses/harnesses.validators';
import { SessionPermissionsService } from '../permissions/session-permissions.service';

// The server the Runner serves to its sessions (D24, D86, D94): on 127.0.0.1, at a port the system
// picks when the Runner starts, stateless — every request carries the run token of a session the
// Runner runs now. Under TOOLS_PATH, its own MCP server, built for each request bound to that session;
// under RELAY_PATH, the workflow MCP server of the control plane, each call relayed with the Runner's
// token beside the run's, so that a run token alone opens nothing (D94). It is the Runner's only
// listener. A request is read only once ToolsAccessUtils lets it through, and never beyond its path's
// MAX_BODY_BYTES; a refusal answers in JSON-RPC's words, as the workflow server's do. Its tools include
// ask_permission, every session's permission prompt tool (D154): a call waits for the session's member
// while its request is open — closed, the harness is gone and nobody waits for the answer.
@Injectable()
export class TicketToolsServer implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger('RunnerTools');
  private readonly server = createServer((req, res) => void this.handle(req, res));
  private port: number | null = null;
  // What each path serves a session's call with.
  private readonly routes: Readonly<Record<string, (call: ServedCall) => Promise<void>>> = {
    [TOOLS_PATH]: (call) => this.serveTools(call),
    [RELAY_PATH]: (call) => this.relay(call),
  };

  constructor(
    private readonly sessions: RunningSessionsService,
    private readonly tools: TicketToolsService,
    private readonly access: ToolsAccessUtils,
    private readonly results: ToolResultUtils,
    private readonly errors: ErrorUtils,
    private readonly bearer: BearerUtils,
    private readonly controlPlane: ControlPlane,
    private readonly permissions: SessionPermissionsService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await new Promise<void>((resolve) => this.server.listen(0, LOCAL_HOST, resolve));
    const address = this.server.address();
    this.port = typeof address === 'object' && address ? address.port : null;
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }

  // Where a session reaches its tools.
  toolsUrl(): string {
    return this.urlOf(TOOLS_PATH);
  }

  // Where a session reaches the workflow MCP server, through this Runner (D94).
  relayUrl(): string {
    return this.urlOf(RELAY_PATH);
  }

  private urlOf(path: string): string {
    const port = assertFound(this.port, () => new ToolsServerNotStarted());
    return `http://${LOCAL_HOST}:${port}${path}`;
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const runToken = this.tokenOf(req.headers.authorization);
    const session = this.sessions.of(runToken);
    const refusal = this.access.refusalOf({
      method: req.method,
      path: req.url ?? '',
      host: req.headers.host,
      contentType: req.headers['content-type'],
      fetchSite: this.headerOf(req.headers['sec-fetch-site']),
      port: this.port ?? 0,
      known: session !== null,
    });
    if (refusal || session === null) {
      this.refuse(res, refusal ?? TOOLS_UNKNOWN_TOKEN);
      return;
    }
    const path = req.url ?? '';
    try {
      const body = await this.textOf(req, MAX_BODY_BYTES[path] ?? 0);
      await this.routes[path]?.({ req, res, session, runToken, body });
    } catch (error) {
      this.logger.error(`Request of run ${session.runId} failed: ${this.errors.messageOf(error)}`);
      if (!res.headersSent) {
        this.refuse(res, TOOLS_BAD_REQUEST);
      }
    }
  }

  // The Runner's own tools, a server built for this request bound to the session.
  private async serveTools({ req, res, session, body }: ServedCall): Promise<void> {
    // Aborted when the request closes: answered, or its harness gone (killed by its timeout).
    const closed = new AbortController();
    const server = this.serverFor(session, closed.signal);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.on('close', () => {
      closed.abort();
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, JSON.parse(body));
  }

  // The call relayed to the workflow MCP server, and its answer handed back as it came: the control
  // plane checks the run token, with this Runner's (D94). A call the control plane did not answer —
  // unreachable, too slow, or the session stopped — is refused 502.
  private async relay({ req, res, session, runToken, body }: ServedCall): Promise<void> {
    const answer = await this.controlPlane
      .relay({
        runToken,
        body,
        headers: this.relayedHeadersOf(req),
        signal: AbortSignal.any([session.stopping, AbortSignal.timeout(RELAY_TIMEOUT_MS)]),
      })
      .catch((error: unknown) => {
        this.logger.warn(
          `A call of run ${session.runId} was not relayed: ${this.errors.messageOf(error)}`,
        );
        return null;
      });
    if (answer === null) {
      this.refuse(res, RELAY_UNREACHABLE);
      return;
    }
    res.writeHead(answer.status, { 'Content-Type': answer.contentType ?? 'application/json' });
    res.end(answer.body);
  }

  // The headers of the session's transport the relay keeps, by RELAYED_HEADERS: never its
  // Authorization, which is its run token.
  private relayedHeadersOf(req: IncomingMessage): Record<string, string> {
    return Object.fromEntries(
      RELAYED_HEADERS.flatMap((name) => {
        const value = this.headerOf(req.headers[name]);
        return value === undefined ? [] : [[name, value]];
      }),
    );
  }

  // The tools, bound to the session: four take a ticket of it; ask_permission, a call of its harness's
  // permission prompt, waiting while the request is open (`closed`).
  private serverFor(session: RunningSession, closed: AbortSignal): McpServer {
    const server = new McpServer(RUNNER_SERVER_INFO);
    server.registerTool(
      RUNNER_TOOLS.open,
      {
        description:
          "Open the worktree of one of your tickets: the Runner fetches the code host, then makes the ticket's repository if it is not there — on its branch, from that branch on the code host when it is there, else from the base branch — and answers its path, its branch and what it was made from (null: it was there, kept as it is). Call it before you work on a ticket, instead of git fetch and git worktree add.",
        inputSchema: ticketToolShape,
      },
      ({ ticket }) => this.results.guarded(() => this.tools.open(session, ticket)),
    );
    server.registerTool(
      RUNNER_TOOLS.sync,
      {
        description:
          'Fetch the code host for one of your tickets, and answer where its base branch and its branch are there. Then bring them into the worktree yourself: git -C <worktree> fetch origin, then merge origin/<branch> or origin/<base branch>.',
        inputSchema: ticketToolShape,
      },
      ({ ticket }) => this.results.guarded(() => this.tools.sync(session, ticket)),
    );
    server.registerTool(
      RUNNER_TOOLS.push,
      {
        description:
          'Push the branch of one of your tickets to the code host: the commit at the head of its branch in its worktree, as that branch, never forced. Commit first. The only way to push: git push from the worktree fails.',
        inputSchema: ticketToolShape,
      },
      ({ ticket }) => this.results.guarded(() => this.tools.push(session, ticket)),
    );
    server.registerTool(
      RUNNER_TOOLS.remove,
      {
        description:
          'Delete the worktree of one of your tickets, with its local branch and its commits not pushed: once its pull request is merged or declined.',
        inputSchema: ticketToolShape,
      },
      ({ ticket }) => this.results.guarded(() => this.tools.remove(session, ticket)),
    );
    server.registerTool(
      RUNNER_TOOLS.ask,
      {
        description:
          "Your harness's permission prompt: it asks your member for what no rule of the session allows — a command outside the sandbox, a tool of an MCP server — and answers once they did. Never call it yourself.",
        inputSchema: permissionPromptCallSchema,
      },
      (call) => this.results.guarded(() => this.permissions.prompted(session.runId, call, closed)),
    );
    return server;
  }

  // The body, read up to its path's limit: the tools' transport parses the JSON-RPC in it, the relay
  // sends it on as it is.
  private async textOf(req: IncomingMessage, maxBytes: number): Promise<string> {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
      size += buffer.length;
      if (size > maxBytes) {
        throw new Error(`a request of more than ${maxBytes} bytes`);
      }
      chunks.push(buffer);
    }
    return Buffer.concat(chunks).toString('utf8');
  }

  private tokenOf(authorization: string | undefined): string {
    return this.bearer.tokenOf(authorization) ?? '';
  }

  private headerOf(value: string | string[] | undefined): string | undefined {
    return Array.isArray(value) ? value[0] : value;
  }

  private refuse(res: ServerResponse, { status, message }: ToolsRefusal): void {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message }, id: null }));
  }
}
