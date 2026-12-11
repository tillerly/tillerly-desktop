import { z } from 'zod';
import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { JSON_RPC, MCP_PROTOCOL_VERSION, TOOLS_OF, WORKFLOW_SERVER_INFO } from './mcp.constants';
import type { JsonRpcError, WorkflowTool } from './mcp.interface';
import type { JsonRpcAnswer, JsonRpcMessage, JsonRpcResult } from './mcp.types';
import { initializeParamsSchema, toolCallParamsSchema } from './mcp.validators';

// The workflow MCP server as the fake answers it (D172), stateless as the API's: a session's message,
// relayed by its Runner, answered as JSON — `initialize`, `tools/list` with its actor's tools,
// `tools/call` with the tool's example answer once its arguments parse by the API's shape (else an
// error result, as the SDK answers one), `ping`; a notification answered by nothing.
export class McpService {
  private readonly methods: ReadonlyMap<
    string,
    (message: JsonRpcMessage, actorType: ActorType) => JsonRpcResult | JsonRpcError
  > = new Map([
    ['initialize', (message: JsonRpcMessage) => this.initialized(message)],
    ['ping', () => ({})],
    ['tools/list', (_message: JsonRpcMessage, actorType: ActorType) => this.toolsOf(actorType)],
    [
      'tools/call',
      (message: JsonRpcMessage, actorType: ActorType) => this.called(message, actorType),
    ],
  ]);

  // A message's answer; null for a notification, which has no id and is answered 202.
  answerOf(message: JsonRpcMessage, actorType: ActorType): JsonRpcAnswer | null {
    if (message.id === undefined) return null;
    const method = this.methods.get(message.method);
    const outcome = method === undefined ? JSON_RPC.methodNotFound : method(message, actorType);
    return 'code' in outcome && typeof outcome.code === 'number'
      ? {
          jsonrpc: '2.0',
          id: message.id,
          error: { code: outcome.code, message: String(outcome.message) },
        }
      : { jsonrpc: '2.0', id: message.id, result: outcome };
  }

  private initialized(message: JsonRpcMessage): JsonRpcResult {
    const params = initializeParamsSchema.safeParse(message.params ?? {});
    return {
      protocolVersion:
        (params.success ? params.data.protocolVersion : undefined) ?? MCP_PROTOCOL_VERSION,
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: WORKFLOW_SERVER_INFO.name, version: WORKFLOW_SERVER_INFO.version },
    };
  }

  private toolsOf(actorType: ActorType): JsonRpcResult {
    return {
      tools: TOOLS_OF[actorType].map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: z.toJSONSchema(tool.input, {
          io: 'input',
          unrepresentable: 'any',
        }) as JsonRpcResult,
      })),
    };
  }

  private called(message: JsonRpcMessage, actorType: ActorType): JsonRpcResult | JsonRpcError {
    const params = toolCallParamsSchema.safeParse(message.params ?? {});
    const tool: WorkflowTool | undefined = params.success
      ? TOOLS_OF[actorType].find((candidate) => candidate.name === params.data.name)
      : undefined;
    if (!params.success || tool === undefined) {
      return {
        code: JSON_RPC.invalidParams,
        message: `Tool ${String(message.params?.name)} not found`,
      };
    }
    const input = tool.input.safeParse(params.data.arguments);
    return input.success
      ? { content: [{ type: 'text', text: JSON.stringify(tool.answer, null, 2) }] }
      : {
          isError: true,
          content: [
            { type: 'text', text: `Input validation error: ${z.prettifyError(input.error)}` },
          ],
        };
  }
}
