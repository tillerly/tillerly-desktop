import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { ErrorUtils } from '../../common/utils/error.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { REFUSED_STATUSES, VENDOR_TIMEOUT_MS } from '../connectors.constants';
import {
  UTF8_CONTINUATION,
  UTF8_CONTINUATION_MASK,
  UTF8_MAX_CONTINUATIONS,
  VENDOR_CONTENT_RANGE_TOTAL,
  VENDOR_JSON_ACCEPT,
  VENDOR_JSON_CONTENT_TYPE,
} from './vendors.constants';
import type {
  VendorJsonAnswer,
  VendorRequest,
  VendorTextRequest,
  VendorTextResponse,
} from './vendors.interface';

// One JSON request of the service to a vendor's API with a stored credential — the Jira, the
// Bitbucket and the Buildkite clients: the same timeout, the same Accept, the body as JSON, and its
// answer parsed by the client's schema. What a failure is called is the client's: it says it in its
// vendor's words, from the status and the body the vendor answered, or from why it could not be
// reached. Whether a status refused the credential is one rule, isRefused, for every connection test.
@Injectable()
export class VendorHttpUtils {
  constructor(
    private readonly errors: ErrorUtils,
    private readonly optional: OptionalUtils,
  ) {}

  async json<T extends z.ZodType>(request: VendorRequest<T>): Promise<z.infer<T>> {
    return (await this.jsonAnswer(request)).body;
  }

  // The same request, answered with the answer's headers beside its body: a vendor that pages its
  // lists by a header says the next page there (GitLab's `x-next-page`).
  async jsonAnswer<T extends z.ZodType>({
    url,
    method = 'GET',
    headers,
    body,
    schema,
    failures,
  }: VendorRequest<T>): Promise<VendorJsonAnswer<z.infer<T>>> {
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: this.jsonHeadersOf(headers, body),
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(VENDOR_TIMEOUT_MS),
      });
    } catch (error) {
      throw failures.unreachable(this.errors.messageOf(error));
    }
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw failures.answered({ status: response.status, text, headers: response.headers });
    }
    return { body: schema.parse(await response.json()), headers: response.headers };
  }

  // The headers of a JSON request: the credential's, the Accept, and the body's type when it has one.
  private jsonHeadersOf(
    headers: Record<string, string>,
    body: object | undefined,
  ): Record<string, string> {
    return Object.fromEntries(
      Object.entries(headers).concat(
        [VENDOR_JSON_ACCEPT],
        this.optional.itemsWhen(body !== undefined, [VENDOR_JSON_CONTENT_TYPE]),
      ),
    );
  }

  // One request for the tail of a text body: a job's log (D163). The credential's headers, the Accept
  // the caller wants and a suffix Range are set on a Headers object (no secret is built into a plain
  // object). A 206 is a success; a status the caller names as an empty body (`emptyStatuses`: a suffix
  // Range of an empty resource is refused) is one too, with nothing read. The tail is cut here whether
  // the vendor honoured the Range or answered the whole body, and begins on a character; the whole
  // size is Content-Range's when the vendor said it, else the body's.
  async text({
    url,
    authHeaders,
    accept,
    tailBytes,
    emptyStatuses,
    failures,
  }: VendorTextRequest): Promise<VendorTextResponse> {
    const headers = new Headers(authHeaders);
    headers.set('Accept', accept);
    headers.set('Range', `bytes=-${tailBytes}`);
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(VENDOR_TIMEOUT_MS),
      });
    } catch (error) {
      throw failures.unreachable(this.errors.messageOf(error));
    }
    if (emptyStatuses.includes(response.status)) {
      return { tail: Buffer.alloc(0), totalBytes: 0 };
    }
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw failures.answered({ status: response.status, text, headers: response.headers });
    }
    const body = Buffer.from(await response.arrayBuffer());
    return {
      tail: this.tailOf(body, tailBytes),
      totalBytes: this.totalBytesOf(response.headers) ?? body.length,
    };
  }

  // The last `bytes` of a UTF-8 text, beginning on a character: a cut at a byte may fall inside one,
  // whose remaining bytes — three at most — are dropped rather than decoded as broken characters.
  private tailOf(text: Buffer, bytes: number): Buffer {
    const cut = text.subarray(Math.max(text.length - bytes, 0));
    let start = 0;
    while (
      start < Math.min(cut.length, UTF8_MAX_CONTINUATIONS) &&
      (cut[start] & UTF8_CONTINUATION_MASK) === UTF8_CONTINUATION
    ) {
      start += 1;
    }
    return cut.subarray(start);
  }

  // The whole resource's size from a `Content-Range: bytes <start>-<end>/<total>`; null when the
  // header is absent or does not name a total.
  private totalBytesOf(headers: Headers): number | null {
    const total = VENDOR_CONTENT_RANGE_TOTAL.exec(headers.get('content-range') ?? '');
    return total ? Number(total[1]) : null;
  }

  // Whether the vendor refused the credential: what marks it refused until a test succeeds. A vendor
  // whose 403 says something else names the statuses that refuse it (JIRA_REFUSED_STATUSES).
  isRefused(status: number | undefined, refusing: readonly number[] = REFUSED_STATUSES): boolean {
    return status !== undefined && refusing.includes(status);
  }
}
