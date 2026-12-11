import type { IncomingHttpHeaders } from 'node:http';
import { z } from 'zod';
import { REFUSAL_CODES, STATUS } from '../http.constants';
import { FakeRefusal } from '../http.errors';
import type { FakeRequest } from '../http.interface';

// A request read by its route's schemas, as the API's pipe reads it: a body, a query or the headers a
// route reads that do not parse are refused 400 REQUEST_REJECTED, zod's summary its message and the
// issues beside it.
export class RequestUtils {
  body<Body>(schema: z.ZodType<Body>, request: FakeRequest): Body {
    return this.parsed(schema, this.jsonOf(request.bodyText));
  }

  query<Query>(schema: z.ZodType<Query>, request: FakeRequest): Query {
    return this.parsed(schema, Object.fromEntries(request.query));
  }

  // The headers a route reads by a contract's schema (the API's sign-in's client).
  headers<Headers>(schema: z.ZodType<Headers>, headers: IncomingHttpHeaders): Headers {
    return this.parsed(schema, headers);
  }

  private parsed<Value>(schema: z.ZodType<Value>, value: unknown): Value {
    const parsed = schema.safeParse(value);
    if (!parsed.success) {
      throw new FakeRefusal(
        STATUS.rejected,
        REFUSAL_CODES.rejected,
        z.prettifyError(parsed.error),
        parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      );
    }
    return parsed.data;
  }

  // An empty body is read as {}: the dashboard sends one on every write, the Runner's reports always.
  private jsonOf(text: string): unknown {
    try {
      return text === '' ? {} : JSON.parse(text);
    } catch {
      throw new FakeRefusal(STATUS.rejected, REFUSAL_CODES.rejected, 'The body is not JSON');
    }
  }
}
