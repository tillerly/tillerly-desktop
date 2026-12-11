import type { ServerResponse } from 'node:http';
import type { z } from 'zod';
import type { ANSWERS } from '@tillerly/contracts/answers.constants';
import type {
  EmptyAnswer,
  FakeCall,
  JsonAnswer,
  RequestIssue,
  StreamAnswer,
} from './http.interface';

// A route of the dashboard whose answer is a row of the API's table of answers (D177): its door, as
// Nest declares it, `METHOD /api/path/:param`.
export type AnswerDoor = keyof typeof ANSWERS;

// What a handler of such a route writes: the input of its schema, which the fake parses before the
// answer leaves, so that a mistake of the fake fails at once.
export type AnswerOf<Door extends AnswerDoor> = z.input<(typeof ANSWERS)[Door]>;

// Who may call a route: a person signed in (by the cookie or the desktop's bearer), a paired Runner
// (its token), or anyone — a sign-in, a pairing asked, a link's lookup.
export type CallerKind = 'person' | 'runner' | 'anyone';

// What a route answers, for its inventory: a JSON body parsed by its schema, no body, or a stream
// of Server-Sent Events.
export type AnswerKind = 'json' | 'empty' | 'stream';

// A field of a refusal's body: its name and its value.
export type RefusalField = [string, string | number | null | RequestIssue[]];

// What a route answers: JSON, no body, or a stream.
export type FakeAnswer = JsonAnswer | EmptyAnswer | StreamAnswer;

// A handler of a route, given the call parsed: its value, now or later.
export type RouteHandler<Body, Query, Value> = (
  call: FakeCall<Body, Query>,
) => Value | Promise<Value>;

// A stream's opening: the call admitted, and the response it writes its events on.
export type StreamOpener = (call: FakeCall<object, object>, response: ServerResponse) => void;

// Who calls, asked: each refuses a request that is not theirs.
export type CallerAsk = Pick<FakeCall<object, object>, 'person' | 'runner'>;
