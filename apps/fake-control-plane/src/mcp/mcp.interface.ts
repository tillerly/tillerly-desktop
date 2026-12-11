import type { z } from 'zod';

// A tool of the workflow MCP server as the fake answers it (D172): its name, its description to the
// agent, the shape of its arguments — the API's (mcp.validators) —, and its example answer.
export interface WorkflowTool {
  name: string;
  description: string;
  input: z.ZodObject;
  answer: object;
}

// What a JSON-RPC answer carries: its result, or its error.
export interface JsonRpcError {
  code: number;
  message: string;
}
