import type { z } from 'zod';
import type { jsonRpcAnswerSchema, jsonRpcMessageSchema } from './mcp.validators';

export type JsonRpcMessage = z.infer<typeof jsonRpcMessageSchema>;

export type JsonRpcAnswer = z.input<typeof jsonRpcAnswerSchema>;

// The result of a method: a JSON object.
export type JsonRpcResult = NonNullable<JsonRpcAnswer['result']>;
