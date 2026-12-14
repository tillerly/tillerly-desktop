import type { Observable } from 'rxjs';

// What the server's own code reads alone, never the dashboard: interfaces that carry a type of
// Node's (Buffer) or of rxjs (Observable), which a contract may not need to typecheck (D177). They
// stay out of common.interface.ts, which @tillerly/contracts exports.

export interface SealInput {
  key: Buffer;
  plaintext: string;
}

export interface OpenInput {
  key: Buffer;
  value: string;
}

// What a stream kept alive is built from (KeptAliveStreamUtils): the events it begins with, the
// comment that keeps it alive and how often it is written, and what its close does — once, whichever
// side closes it.
export interface KeptAliveStreamInput<E> {
  first: Observable<E>;
  keepalive: E;
  keepaliveMs: number;
  closed: () => void;
}

// A stream kept alive (D194): what its subscriber reads — Nest's @Sse —, how an event is written to
// it, and how this side ends it.
export interface KeptAliveStream<E> {
  events: Observable<E>;
  push: (event: E) => void;
  end: () => void;
}
