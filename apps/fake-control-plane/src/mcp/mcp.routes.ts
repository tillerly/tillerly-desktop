import {
  MCP_PATH,
  RUN_TOKEN_HEADER,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import type { HeadersUtils } from '../common/utils/headers.utils';
import type { FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { McpRelayService } from './mcp-relay.service';
import { jsonRpcAnswerSchema, jsonRpcMessageSchema } from './mcp.validators';

// The /mcp relay's routes (D94, D172): a session's call with its Runner's token and the run's
// (RUN_TOKEN_HEADER), and the methods of HTTP the stateless server refuses.
export class McpRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly relay: McpRelayService,
    private readonly headers: HeadersUtils,
  ) {}

  routes(): readonly FakeRoute[] {
    const path = `/${MCP_PATH}`;
    return [
      this.define.either(
        `POST ${path}`,
        jsonRpcAnswerSchema,
        { caller: 'runner', body: jsonRpcMessageSchema },
        (call) =>
          this.relay.relay(
            call.runner().userId,
            this.headers.valueOf(call.headers, RUN_TOKEN_HEADER) ?? '',
            call.body,
          ),
      ),
      this.refusedMethod(`GET ${path}`),
      this.refusedMethod(`DELETE ${path}`),
    ];
  }

  private refusedMethod(door: string): FakeRoute {
    return this.define.either(door, jsonRpcAnswerSchema, { caller: 'runner' }, () =>
      this.relay.refusedMethod(),
    );
  }
}
