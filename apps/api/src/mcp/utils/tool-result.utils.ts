import { Injectable, Logger } from '@nestjs/common';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { INTERNAL_ERROR } from '../../common/common.constants';
import type { ErrorAnswer } from '../../common/common.types';
import { DomainError } from '../../common/domain-error';
import { ErrorUtils } from '../../common/utils/error.utils';

// What a tool answers: its value as JSON, or the refusal in the words the dashboard gets, with the
// same code beside it. A failure that is not a refusal is a bug: logged with its cause, answered
// without it, so no query, payload or secret it quotes reaches the agent.
@Injectable()
export class ToolResultUtils {
  private readonly logger = new Logger('WorkflowMcp');

  constructor(private readonly errors: ErrorUtils) {}

  async guarded(handler: () => Promise<object>): Promise<CallToolResult> {
    try {
      return this.ok(await handler());
    } catch (error) {
      return this.fail(error);
    }
  }

  private ok(value: object): CallToolResult {
    return { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] };
  }

  private fail(error: unknown): CallToolResult {
    const { code, message } = this.answerOf(error);
    return { isError: true, content: [{ type: 'text', text: message }], _meta: { code } };
  }

  private answerOf(error: unknown): ErrorAnswer {
    if (error instanceof DomainError) {
      return { code: error.code, message: error.message };
    }
    this.logger.error(
      `Tool failed: ${this.errors.messageOf(error)}`,
      error instanceof Error ? error.stack : undefined,
    );
    return INTERNAL_ERROR;
  }
}
