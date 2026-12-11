import type { IncomingHttpHeaders, ServerResponse } from 'node:http';
import type { PairedRunner } from '../runner/runner.interface';
import type { PersonInTenant } from '../world/world.interface';
import type { AnswerKind, CallerKind, FakeAnswer } from './http.types';

// A request as the fake read it, before any route parsed it: its method, its path and query, its
// headers and its body's text.
export interface FakeRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: IncomingHttpHeaders;
  bodyText: string;
}

// The route a request matched: its door, the values of its parameters, and the tenant its path names
// (`/api/tenants/:tenantId/...`) — null on a route of before, which acts in the person's
// organization.
export interface MatchedRoute {
  route: FakeRoute;
  params: ReadonlyMap<string, string>;
  tenantId: string | null;
}

// What a handler is given: the body and the query its route parsed, its parameters, and who calls —
// asked, never assumed: the server admitted the caller its route names before the handler runs.
export interface FakeCall<Body, Query> {
  body: Body;
  query: Query;
  headers: IncomingHttpHeaders;
  // A parameter of the door, by its name (`id` of `/api/plans/:id`).
  param(name: string): string;
  // The person signed in, in the tenant the request acts in.
  person(): PersonInTenant;
  // The paired Runner whose token the request carries.
  runner(): PairedRunner;
  // A header of the answer: a sign-in's cookie, the desktop's token.
  setAnswerHeader(name: string, value: string): void;
}

// An answer with a JSON body, already parsed by its schema; its extra headers (Set-Cookie, the
// desktop's token).
export interface JsonAnswer {
  kind: 'json';
  status: number;
  body: object;
  headers: ReadonlyMap<string, string>;
}

// An answer with no body: 204, or 202 for what answers nothing whatever it was given.
export interface EmptyAnswer {
  kind: 'empty';
  status: number;
  headers: ReadonlyMap<string, string>;
}

// A stream of Server-Sent Events, open until either side closes it.
export interface StreamAnswer {
  kind: 'stream';
  open(response: ServerResponse): void;
}

// One route of the fake: its door, who may call it, what it answers, and how.
export interface FakeRoute {
  door: string;
  caller: CallerKind;
  answer: AnswerKind;
  handle(request: FakeRequest, matched: MatchedRoute): Promise<FakeAnswer>;
}

// A refusal as the API answers one (errorAnswerSchema), with its status.
export interface RefusalAnswer {
  status: number;
  code: string;
  message: string;
  issues: RequestIssue[] | null;
  details: readonly RefusalDetail[];
}

// A field a refusal says beside its code and message: its name and its value.
export interface RefusalDetail {
  name: string;
  value: string | number | null;
}

export interface RequestIssue {
  path: string;
  message: string;
}

// What the local access policy reads of a request (LOCAL_ACCESS_RULES).
export interface LocalAccessFacts {
  method: string;
  // The Host, lower case, its port included.
  host: string;
  // The browser's Sec-Fetch-Site; null from anything that is no browser.
  fetchSite: string | null;
  contentType: string;
}

// One rule of the local access policy: when it holds, and the refusal when it does not.
export interface LocalAccessRule {
  holds(facts: LocalAccessFacts): boolean;
  status: number;
  code: string;
  message: string;
}
