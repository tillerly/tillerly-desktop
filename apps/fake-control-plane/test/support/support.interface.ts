import type { ExampleCaller } from './support.types';

// One call of a route, as the test of every route makes it: the door it reaches, the path it asks
// — its parameters the example's ids —, the body it sends, who sends it — the example person signed in
// by default, a paired Runner, or nobody —, and the status it expects: a write that answers a view,
// 200 or 201 as Nest answers it; one that answers nothing, 204.
export interface RouteExample {
  door: string;
  path: string;
  body?: object;
  as?: ExampleCaller;
  status: number;
}

// An answer as a test met it: its status, and its body read as JSON — null when it has none.
export interface MetAnswer {
  status: number;
  body: object | null;
}

// A real Runner started in the test's process: the code it printed last, none before it asked; and
// its stop.
export interface RealRunner {
  printedCode(): Promise<string | null>;
  stop(): Promise<void>;
}

// An event a stream wrote: its name and its data, read as JSON.
export interface HeardEvent {
  type: string;
  data: object;
}
