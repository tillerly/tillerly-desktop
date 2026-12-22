import { Injectable } from '@nestjs/common';
import { JsonUtils } from '../../../common/utils/json.utils';
import { MCP_TRANSPORT_PREFIX } from '../probes.constants';
import { mcpRefusalBodySchema } from '../probes.validators';
import type { McpRefusalBody } from '../probes.types';

// `McpCauseUtils`: what an MCP server said when a request failed, in its vendor's words — the MCP SDK's
// transport prefix taken off, and a JSON body read for its message, or its OAuth error and description —,
// the text as it came otherwise.
@Injectable()
export class McpCauseUtils {
  constructor(private readonly json: JsonUtils) {}

  vendorWordsOf(cause: string): string {
    const answered = cause.replace(MCP_TRANSPORT_PREFIX, '');
    const body = this.json.parseText({ text: answered, schema: mcpRefusalBodySchema });
    return (body && this.wordsOf(body)) || answered;
  }

  private wordsOf({ message, error, error_description }: McpRefusalBody): string {
    return message ?? [error, error_description].filter(Boolean).join(': ');
  }
}
