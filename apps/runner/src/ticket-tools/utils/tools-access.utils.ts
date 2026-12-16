import { Injectable } from '@nestjs/common';
import { MAX_BODY_BYTES, TOOLS_UNKNOWN_TOKEN } from '../ticket-tools.constants';
import type { ToolsAccessRule, ToolsRefusal, ToolsRequestFacts } from '../ticket-tools.interface';
import { LOCAL_HOST } from '../../config/config.constants';

// Who the Runner's server answers (D86, D94): a session it runs now, on 127.0.0.1, over JSON, on its
// tools' path or its relay's. It listens
// on the loopback only, which keeps the network out but not the browser: a page the member opens can
// send requests to 127.0.0.1, and with DNS rebinding read the answers. So the Host must be the
// server's own, a request a browser sends is refused (it says where it comes from: Sec-Fetch-Site),
// and a token of no session running here is unknown — as an expired one.
@Injectable()
export class ToolsAccessUtils {
  // The first rule that does not hold refuses the request.
  private readonly rules: readonly ToolsAccessRule[] = [
    {
      holds: ({ host, port }) => host === `${LOCAL_HOST}:${port}`,
      refusal: {
        status: 403,
        code: 'HOST_NOT_ALLOWED',
        message: `The machine's tools answer on ${LOCAL_HOST} only.`,
      },
    },
    {
      holds: ({ fetchSite }) => fetchSite === undefined,
      refusal: {
        status: 403,
        code: 'CROSS_SITE_REQUEST',
        message: 'Requests from a browser are refused.',
      },
    },
    {
      holds: ({ method, path }) => method === 'POST' && Object.hasOwn(MAX_BODY_BYTES, path),
      refusal: { status: 404, code: 'NOT_FOUND', message: 'Not found.' },
    },
    {
      holds: ({ contentType }) => this.mediaTypeOf(contentType) === 'application/json',
      refusal: { status: 415, code: 'NOT_JSON', message: 'A request is JSON.' },
    },
    { holds: ({ known }) => known, refusal: TOOLS_UNKNOWN_TOKEN },
  ];

  refusalOf(request: ToolsRequestFacts): ToolsRefusal | null {
    return this.rules.find((rule) => !rule.holds(request))?.refusal ?? null;
  }

  private mediaTypeOf(contentType: string | undefined): string {
    return (contentType ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  }
}
