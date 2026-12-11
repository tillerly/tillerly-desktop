import type { z } from 'zod';
import type { FakeCall, FakeRoute } from './http.interface';
import type { CallerKind } from './http.types';

// What a route reads of a request: who may call it, and the schemas of its body and its query — the
// contract's, so that every request is parsed by it (D172). None given: nothing read. Its status, when
// it is not Nest's default (a POST 201, any other 200, a route with no body 204): a POST the API marks
// @HttpCode(200), a 202 for what answers nothing whatever it was given.
export interface RouteRequest<Body, Query> {
  caller: CallerKind;
  body?: z.ZodType<Body>;
  query?: z.ZodType<Query>;
  status?: number;
}

// A call as the route definitions keep it: the headers its handler set on the answer.
export interface AnsweringCall<Body, Query> extends FakeCall<Body, Query> {
  answerHeaders: ReadonlyMap<string, string>;
}

// What a route that answers a body or none gives back: its status, and its body — null for none.
export interface EitherAnswer<Body> {
  status: number;
  body: Body | null;
}

// Every domain's routes are one class giving its list (the composition root joins them).
export interface RouteGroup {
  routes(): readonly FakeRoute[];
}
