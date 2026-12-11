import { z } from 'zod';
import { ANSWERS } from '@tillerly/contracts/answers.constants';
import { TENANT_ROUTE_PARAM } from '@tillerly/contracts/tenants/tenants.constants';
import type { CallersService } from '../../identity/callers.service';
import { JSON_STATUS_BY_METHOD, STATUS } from '../http.constants';
import { FakeAnswerInvalid } from '../http.errors';
import type { FakeRequest, FakeRoute, MatchedRoute } from '../http.interface';
import type { AnsweringCall, EitherAnswer, RouteRequest } from '../http-routes.interface';
import type {
  AnswerDoor,
  AnswerOf,
  CallerAsk,
  CallerKind,
  RouteHandler,
  StreamOpener,
} from '../http.types';
import type { RequestUtils } from './request.utils';

// What a route reads when its request names no schema: nothing.
const NOTHING = z.object({});

// How a route is written: a door, who may call it, the schemas its request is parsed by, and a handler
// — the route of a row of ANSWERS answers that row's schema, parsed before it leaves (D172); another
// JSON route the schema it names (the protocol's, for the Runner); a route with no body 204 (or what it
// says); a stream its events. Who calls is admitted before the request is parsed, as the API's guards
// run before its pipes: a person signed in, a paired Runner, or anyone.
export class RouteDefinitionsUtils {
  // Asking who calls refuses whoever a route does not admit.
  private readonly admissions: Record<CallerKind, (ask: CallerAsk) => void> = {
    person: (ask) => ask.person(),
    runner: (ask) => ask.runner(),
    anyone: () => undefined,
  };

  constructor(
    private readonly callers: CallersService,
    private readonly requests: RequestUtils,
  ) {}

  // A route of the table of answers (D177): its answer is the row's schema.
  answered<Door extends AnswerDoor, Body = object, Query = object>(
    door: Door,
    request: RouteRequest<Body, Query>,
    handle: RouteHandler<Body, Query, AnswerOf<Door>>,
  ): FakeRoute {
    return this.json(door, ANSWERS[door], request, handle);
  }

  // A JSON route outside the table — the Runner's, a pairing's —: its answer is the schema it names.
  json<Schema extends z.ZodType<object>, Body = object, Query = object>(
    door: string,
    answer: Schema,
    request: RouteRequest<Body, Query>,
    handle: RouteHandler<Body, Query, z.input<Schema>>,
  ): FakeRoute {
    return {
      door,
      caller: request.caller,
      answer: 'json',
      handle: async (fake, matched) => {
        const call = this.callOf(fake, matched, request);
        const value = await handle(call);
        return {
          kind: 'json',
          status:
            request.status ?? JSON_STATUS_BY_METHOD.get(door.split(' ')[0] ?? '') ?? STATUS.ok,
          body: this.parsedAnswer(door, answer, value),
          headers: call.answerHeaders,
        };
      },
    };
  }

  // A route with no body: 204, or the status it names.
  empty<Body = object, Query = object>(
    door: string,
    request: RouteRequest<Body, Query>,
    handle: RouteHandler<Body, Query, void>,
  ): FakeRoute {
    return {
      door,
      caller: request.caller,
      answer: 'empty',
      handle: async (fake, matched) => {
        const call = this.callOf(fake, matched, request);
        await handle(call);
        return {
          kind: 'empty',
          status: request.status ?? STATUS.noContent,
          headers: call.answerHeaders,
        };
      },
    };
  }

  // A route that answers a JSON body or none, by what it was sent (the /mcp relay: a request is
  // answered, a notification is not): its handler writes the answer, its JSON parsed by `answer`.
  either<Schema extends z.ZodType<object>, Body = object, Query = object>(
    door: string,
    answer: Schema,
    request: RouteRequest<Body, Query>,
    handle: RouteHandler<Body, Query, EitherAnswer<z.input<Schema>>>,
  ): FakeRoute {
    return {
      door,
      caller: request.caller,
      answer: 'json',
      handle: async (fake, matched) => {
        const call = this.callOf(fake, matched, request);
        const value = await handle(call);
        return value.body === null
          ? { kind: 'empty', status: value.status, headers: call.answerHeaders }
          : {
              kind: 'json',
              status: value.status,
              body: this.parsedAnswer(door, answer, value.body),
              headers: call.answerHeaders,
            };
      },
    };
  }

  // A stream of Server-Sent Events: admitted, then opened on the response.
  stream(door: string, caller: CallerKind, open: StreamOpener): FakeRoute {
    return {
      door,
      caller,
      answer: 'stream',
      handle: (fake, matched) => {
        const call = this.callOf<object, object>(fake, matched, { caller });
        return Promise.resolve({ kind: 'stream', open: (response) => open(call, response) });
      },
    };
  }

  private callOf<Body, Query>(
    fake: FakeRequest,
    matched: MatchedRoute,
    request: RouteRequest<Body, Query>,
  ): AnsweringCall<Body, Query> {
    const answerHeaders = new Map<string, string>();
    const ask: CallerAsk = {
      person: () => this.callers.person(fake.headers, this.tenantOf(matched)),
      runner: () => this.callers.runner(fake.headers),
    };
    this.admissions[request.caller](ask);
    return {
      body: this.requests.body(request.body ?? (NOTHING as z.ZodType<Body>), fake),
      query: this.requests.query(request.query ?? (NOTHING as z.ZodType<Query>), fake),
      headers: fake.headers,
      param: (name) => matched.params.get(name) ?? '',
      person: ask.person,
      runner: ask.runner,
      setAnswerHeader: (name, value) => {
        answerHeaders.set(name, value);
      },
      answerHeaders,
    };
  }

  // The tenant a request acts in: the one its door names (`:tenantId`, every route of the work); none on
  // a route of the person's (`/api/me`), which reads no member.
  private tenantOf(matched: MatchedRoute): string | null {
    return matched.params.get(TENANT_ROUTE_PARAM) ?? null;
  }

  private parsedAnswer(door: string, schema: z.ZodType<object>, value: unknown): object {
    const parsed = schema.safeParse(value);
    if (!parsed.success) throw new FakeAnswerInvalid(door, z.prettifyError(parsed.error));
    return parsed.data;
  }
}
