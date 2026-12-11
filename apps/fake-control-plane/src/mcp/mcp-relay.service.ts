import { STATUS } from '../http/http.constants';
import type { EitherAnswer } from '../http/http-routes.interface';
import type { RunsService } from '../runs/runs.service';
import { JSON_RPC, METHOD_NOT_ALLOWED, UNKNOWN_RUN_TOKEN } from './mcp.constants';
import type { McpService } from './mcp.service';
import type { JsonRpcAnswer, JsonRpcMessage } from './mcp.types';

// The /mcp relay (D94, D172): a session's call, relayed by its Runner with the run's token — a run of the
// Runner's person, else refused 401 as the API refuses it —, answered by the workflow server of the
// run's actor (McpService); a notification answered 202 with no body; GET and DELETE refused 405, as
// the API's stateless server. Its refusals are JSON-RPC's.
export class McpRelayService {
  constructor(
    private readonly runs: RunsService,
    private readonly mcp: McpService,
  ) {}

  relay(userId: string, runToken: string, message: JsonRpcMessage): EitherAnswer<JsonRpcAnswer> {
    const located = this.runs.byRunToken(userId, runToken);
    if (located === undefined) return this.refusal(STATUS.unauthenticated, UNKNOWN_RUN_TOKEN);
    const answer = this.mcp.answerOf(message, located.run.detail.actorType);
    return answer === null
      ? { status: STATUS.accepted, body: null }
      : { status: STATUS.ok, body: answer };
  }

  refusedMethod(): EitherAnswer<JsonRpcAnswer> {
    return this.refusal(STATUS.methodNotAllowed, METHOD_NOT_ALLOWED);
  }

  private refusal(status: number, message: string): EitherAnswer<JsonRpcAnswer> {
    return {
      status,
      body: { jsonrpc: '2.0', id: null, error: { code: JSON_RPC.refused, message } },
    };
  }
}
