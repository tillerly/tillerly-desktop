import type { DashboardPart, SignInEvent } from './dashboard.types';

// A route of the control plane the main process tells apart (D180): its method and its path, without
// its query.
export interface ForwardedRoute {
  method: string;
  path: string;
}

// A request of the page for the control plane, as the protocol's handler read it, or one the main
// process makes itself (the pairing's approval, D180): its method, its path with its query, the
// headers the page sent — of which a few are forwarded — and its body.
export interface ForwardedRequest {
  method: string;
  path: string;
  headers: Headers;
  body: ArrayBuffer | null;
}

// What the main process adds to every request it forwards: who asks, the machine's name on
// the routes that begin a sign-in, and the sign-in's token once there is one.
export interface DesktopFacts {
  client: string;
  deviceName: string | null;
  token: string | null;
}

// An answer of the control plane, read for what it says of the sign-in (SignInEventsUtils): the route
// it answers, its status, and the token it carries, if any.
export interface AnsweredRoute {
  route: ForwardedRoute;
  status: number;
  token: string | null;
}

// An answer of the control plane as the application's own parts are told it (D204): its route and its
// status, never its body nor its token.
export interface ForwardedAnswer {
  route: ForwardedRoute;
  status: number;
}

// One rule of what an answer says of the sign-in: when it holds, the event.
export interface SignInEventRule {
  holds: (answered: AnsweredRoute) => boolean;
  event: SignInEvent;
}

// One rule of where a request of the protocol goes (DashboardProtocolService): when its URL holds, the
// part of the application that answers it.
export interface DashboardRouteRule {
  holds: (url: URL) => boolean;
  part: DashboardPart;
}
