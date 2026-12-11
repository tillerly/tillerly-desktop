import {
  Controller,
  Delete,
  Get,
  Headers,
  Logger,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Request, Response } from 'express';
import { DOMAIN_ERROR_STATUS, INTERNAL_ERROR } from '../common/common.constants';
import { DomainError } from '../common/domain-error';
import { assertNoRefusal } from '../common/assert';
import { ErrorUtils } from '../common/utils/error.utils';
import { RunTokensService } from '../runs/dispatch/run-tokens.service';
import { SignedInByToken } from '../members/signed-in-by-token.decorator';
import { NOT_ALLOWED, UNKNOWN_TOKEN } from './mcp.constants';
import type { JsonRpcRefusal } from './mcp.interface';
import { WorkflowMcpService } from './workflow-mcp.service';
import {
  MCP_PATH,
  RUN_TOKEN_HEADER,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { RunnerTokenGuard } from '../runners/runner-token.guard';
import { CurrentRunnerOf } from '../runners/current-runner.decorator';
import type { PairedRunnerRef } from '../runners/runners.interface';
import { AuthFailuresService } from '../rate-limit/auth-failures.service';
import { FAILURE_KINDS } from '../rate-limit/rate-limit.constants';
import { ClientAddressUtils } from '../rate-limit/utils/client-address.utils';

// The workflow MCP server of the agents, stateless, reached through their Runner's relay (D94): every
// request carries the Runner's token, which RunnerTokenGuard reads as on its other routes, and the
// token of its run (RUN_TOKEN_HEADER), taken only from the Runner of the run's owner. Unknown,
// expired and another member's run tokens answer the same, and count against the client's address
// (D97): past its failures, they are refused 429 — by the exception filter, as RateLimitGuard refuses
// a request on /mcp, { code, message } rather than JSON-RPC. A right token passes, whatever the
// address's failures.
@Controller(MCP_PATH)
@SignedInByToken()
@UseGuards(RunnerTokenGuard)
export class McpController {
  private readonly logger = new Logger('McpController');

  constructor(
    private readonly tokens: RunTokensService,
    private readonly workflow: WorkflowMcpService,
    private readonly errors: ErrorUtils,
    private readonly failures: AuthFailuresService,
    private readonly clients: ClientAddressUtils,
  ) {}

  @Post()
  async handle(
    @Req() req: Request,
    @Res() res: Response,
    @CurrentRunnerOf() runner: PairedRunnerRef,
    @Headers(RUN_TOKEN_HEADER) runToken?: string,
  ): Promise<void> {
    const context = this.tokens.resolve(runToken ?? '', runner);
    if (!context) {
      assertNoRefusal(
        this.failures.recordFailure(this.clients.failureKeyOf(req, FAILURE_KINDS.runToken)),
      );
      this.jsonRpcError(res, UNKNOWN_TOKEN);
      return;
    }
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.on('close', () => void transport.close());
    try {
      const server = this.workflow.createServer(context);
      res.on('close', () => void server.close());
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      this.logger.error(`Request of run ${context.runId} failed: ${this.errors.messageOf(error)}`);
      if (!res.headersSent) {
        this.jsonRpcError(res, this.refusalOf(error));
      }
    }
  }

  @Get()
  get(@Res() res: Response): void {
    this.jsonRpcError(res, NOT_ALLOWED);
  }

  @Delete()
  delete(@Res() res: Response): void {
    this.jsonRpcError(res, NOT_ALLOWED);
  }

  // A refusal of the run (no project, no plan) in its own words; anything else without its cause.
  private refusalOf(error: unknown): JsonRpcRefusal {
    return error instanceof DomainError
      ? { status: DOMAIN_ERROR_STATUS[error.kind], message: error.message }
      : { status: 500, message: INTERNAL_ERROR.message };
  }

  private jsonRpcError(res: Response, { status, message }: JsonRpcRefusal): void {
    res.status(status).json({ jsonrpc: '2.0', error: { code: -32000, message }, id: null });
  }
}
