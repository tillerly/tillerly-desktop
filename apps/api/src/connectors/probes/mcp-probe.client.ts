import { Injectable } from '@nestjs/common';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { ErrorUtils } from '../../common/utils/error.utils';
import { MCP_PROBE_TIMEOUT_MS } from './probes.constants';
import type { McpProbeInput, McpProbeResult } from './probes.interface';
import { VendorHttpUtils } from '../vendors/vendor-http.utils';
import { McpCauseUtils } from './utils/mcp-cause.utils';

// Connects to a remote MCP server with the stored headers and lists its tools; a failure's cause in
// the vendor's words (McpCauseUtils).
@Injectable()
export class McpProbeClient {
  constructor(
    private readonly errors: ErrorUtils,
    private readonly http: VendorHttpUtils,
    private readonly causes: McpCauseUtils,
  ) {}

  async probe({ url, headers }: McpProbeInput): Promise<McpProbeResult> {
    const client = new Client({ name: 'tillerly', version: '0.1.0' });
    const transport = new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers } });
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`no answer within ${MCP_PROBE_TIMEOUT_MS / 1000} seconds`)),
        MCP_PROBE_TIMEOUT_MS,
      );
    });
    try {
      await Promise.race([client.connect(transport), timeout]);
      const { tools } = await Promise.race([client.listTools(), timeout]);
      const toolNames = tools.map((tool) => tool.name);
      return {
        ok: true,
        rejected: false,
        toolNames,
        message: `Connected: ${toolNames.length} tools`,
        status: null,
        cause: null,
      };
    } catch (error) {
      const status = this.httpStatusOf(error);
      const rejected = this.http.isRefused(status);
      const cause = this.causes.vendorWordsOf(this.errors.messageOf(error));
      const message = rejected
        ? `The server refused the credential (${status}): check it, or create a new one`
        : `Not reachable: ${cause}`;
      return { ok: false, rejected, toolNames: [], message, status: status ?? null, cause };
    } finally {
      clearTimeout(timer);
      await client.close().catch(() => undefined);
    }
  }

  private httpStatusOf(error: unknown): number | undefined {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      typeof error.code === 'number'
    ) {
      return error.code;
    }
    const match = /\b(401|403)\b/.exec(this.errors.messageOf(error));
    return match ? Number(match[1]) : undefined;
  }
}
