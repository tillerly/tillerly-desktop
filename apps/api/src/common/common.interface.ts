import type { z } from 'zod';
import type { ErrorAnswer, JsonValue, PeriodBucket, PeriodName } from './common.types';

// A text that must be JSON of one shape, read without ever quoting it: a secret, for one.
export interface JsonText<T> {
  text: string | null;
  schema: z.ZodType<T>;
}

// A jsonb column of a row, parsed by the database, and what it reads as when it is null or of another
// shape.
export interface JsonValueColumn<T> {
  value: JsonValue;
  schema: z.ZodType<T>;
  fallback: T;
}

// A value kept in memory until it expires (TtlCacheUtils): one rebuilt from the database or the remote
// service, never a decision.
export interface TtlEntry<V> {
  value: V;
  expiresAt: number;
}

// A reading kept once it succeeds (TtlCacheUtils.keptOnSuccess), and what a failed one answers.
export interface SuccessReading<V> {
  read: () => Promise<V>;
  failed: V;
}

// How long a value is kept, from when (now, unless said).
export interface TtlOptions {
  ttlMs: number;
  now?: number;
}

// The Prisma arguments of a page: one row more than the page, to know whether another one follows.
export interface PageArgs {
  take: number;
  cursor?: { id: string };
  skip?: number;
}

export interface PageSlice<T> {
  rows: T[];
  next: string | null;
}

export interface LocalAccessPolicy {
  hosts: ReadonlySet<string>;
  origins: ReadonlySet<string>;
  // The API's own port on this machine, which the platform API answers on alone (D114).
  localHosts: ReadonlySet<string>;
  // The name of the sign-in's cookie (AppConfig.signInCookie): a request carrying it and a bearer is
  // refused, one identity per request.
  signInCookie: string;
}

// What a rule may read of a request: its method, its target as the request line gave it, its path (the
// target without the query), eight headers.
export interface RequestFacts {
  method: string;
  target: string;
  path: string;
  host?: string;
  origin?: string;
  contentType?: string;
  fetchSite?: string;
  authorization?: string;
  // X-Forwarded-For: set by the proxy on every request it forwards (D93).
  forwardedFor?: string;
  // Tillerly-Client: Tillerly Desktop's main process says it on every request (D175).
  client?: string;
  cookie?: string;
}

// A place of a body still to read (NullCharacterUtils): its value, read by jsonLevelSchema, its key
// in the place holding it, and that place's index among those read — none for the body's root. A
// place names its holder rather than its whole path, so that a body nested deep takes no more memory
// than its places.
export interface JsonPlace {
  value: unknown;
  key: string;
  holder: number | null;
}

export interface LocalAccessRefusal {
  status: number;
  code: string;
  message: string;
}

export interface LocalAccessRule {
  applies: (request: RequestFacts) => boolean;
  holds: (request: RequestFacts, policy: LocalAccessPolicy) => boolean;
  refusal: LocalAccessRefusal;
}

// A rule of a table guarding one use case: the first that does not hold refuses it.
export interface Rule<Facts, Refusal> {
  holds: (facts: Facts) => boolean;
  refusal: (facts: Facts) => Refusal;
}

// What the policy is built from: the ports the service is reached on on this machine (its own, and
// Vite's in development only: AppConfig.dashboardDevPorts), and the dashboard's origins
// (AppConfig.dashboardOrigins: the public URL behind a proxy, D93, which is the API's origin too;
// without one, Vite's; none on a person's machine), and the sign-in cookie's name
// (AppConfig.signInCookie).
export interface LocalAccessSetup {
  apiPort: number;
  dashboardDevPorts: readonly number[];
  dashboardOrigins: readonly string[];
  signInCookie: string;
}

export interface StatusAnswer {
  status: number;
  answer: ErrorAnswer;
}

// The days read, in a time zone, and how they are grouped (Outcomes, D149): the period asked, from
// `currentFrom` to the day before `to`, and the previous one of the same length, from `previousFrom`.
// Days are calendar days (`2026-11-19`); `tz` an IANA time zone, in which a day begins at its midnight.
export interface PeriodWindow {
  previousFrom: string;
  currentFrom: string;
  to: string;
  tz: string;
  bucket: PeriodBucket;
}

// Where a fact of a window falls: its period, and the first day of its bucket in the viewer's time
// zone.
export interface PeriodPlace {
  period: PeriodName;
  bucket: string;
}

// A member counted in a group from one instant to the next, either end open when null: a stay in a
// team, or the whole history of a member (Outcomes' scope).
export interface MemberStay {
  group: string;
  memberId: string;
  from: Date | null;
  to: Date | null;
}

// A git remote read (D164): its host — lowercased, an `ssh.` or `altssh.` endpoint read as the
// host it serves — and the path of its repository on it, its case kept, with no `.git`.
export interface RemoteParts {
  host: string;
  path: string;
}

// Work a route does once its answer is sent (AfterAnswerUtils): the answer's timing is then the
// same whatever the work finds. It never reaches the caller: a failure is logged as `failure`, with
// what the error is and never what it says.
export interface AfterAnswer {
  run: () => Promise<void>;
  failure: string;
}

// A code host's remotes (D164): its host, compared whole, and the shape of a repository's path on
// it — owner/name, or a group's path of any depth then a name.
export interface RemoteShape {
  host: string;
  path: RegExp;
}
