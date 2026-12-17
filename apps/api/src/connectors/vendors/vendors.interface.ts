import type { z } from 'zod';
import type { DomainError } from '../../common/domain-error';
import type { TrackerKind } from '../trackers/trackers.types';

// What the domain offers the providers (D130): the connection of a member's connector, its URL and
// the headers its credential authenticates with — never the secret itself —, and one JSON request to
// a vendor's API. A provider imports this folder and the ports' contracts, nothing else of the domain.

// The connection of a member's connector, ready for a client: its name, its URL as stored (null when
// none is), and the headers of its credential.
export interface VendorConnection {
  name: string;
  url: string | null;
  headers: Record<string, string>;
}

// What a member's connector has, read without its secret: whether a credential is stored on it, and
// its URL as stored.
export interface VendorConnectorPresence {
  hasCredential: boolean;
  url: string | null;
}

// How a client refuses a connection it cannot use, in its vendor's words and with its own error, as
// it refuses an answer (VendorFailures): no such connector, no credential on it, or one that expired.
export interface VendorConnectionFailures {
  notFound: () => DomainError;
  noCredential: (name: string) => DomainError;
  expired: (expiry: ConnectionExpiry) => DomainError;
}

// The sentences a connection's failures are said in (D196): the models of VendorFailureSentencesUtils,
// or the vendor's own.
export interface VendorFailureSentences {
  notFound: () => string;
  noCredential: (name: string) => string;
  expired: (expiry: ConnectionExpiry) => string;
  unreachable: (cause: string) => string;
}

// What a provider tells the failures' util of its vendor (D196): its name and the word of its
// credential the models are said with, the error a sentence is thrown as, and the sentences it says
// (the models, or its own). The context is what a call knows that the strategy does not: the error of
// the port that reads (GitHub, GitLab), the site asked (Jira), or nothing (null).
export interface VendorFailureStrategy<C> {
  vendor: string;
  credential: string;
  errorOf: (context: C, sentence: string) => DomainError;
  sentencesOf: (context: C, models: VendorFailureSentences) => VendorFailureSentences;
}

// The connector whose credential expired, and the day it did.
export interface ConnectionExpiry {
  name: string;
  on: string;
}

// The site of a tracker a member reads: the connector of that tracker whose URL it is.
export interface VendorSiteQuery {
  tracker: TrackerKind;
  siteUrl: string | null;
}

// The comments a vendor read on a pull request or an issue, in its own shape, and what tells which are heard
// (HeardCommentsUtils, D212): their author's key there, null for one it does not name; whether the
// repository is public; and whether a comment's author may write in it.
export interface HeardCommentsQuery<T> {
  comments: readonly T[];
  authorOf: (comment: T) => string | null;
  isPublic: () => Promise<boolean>;
  mayWrite: (author: string, comment: T) => Promise<boolean>;
}

// Where a client sends its requests, and how it authenticates.
export interface ClientConnection {
  baseUrl: string;
  headers: Record<string, string>;
}

// What a vendor answered that was not a success: its status, its body as text and its headers (a rate
// limit's reset is in them), for the client to say why in its vendor's words.
interface VendorAnswer {
  status: number;
  text: string;
  headers: Headers;
}

// The errors a client of a vendor throws: the vendor could not be reached (why), or it answered so.
export interface VendorFailures {
  unreachable: (cause: string) => Error;
  answered: (answer: VendorAnswer) => Error;
}

// One JSON request to a vendor's API (VendorHttpUtils.json).
export interface VendorRequest<T extends z.ZodType> {
  url: string;
  method?: 'GET' | 'POST';
  headers: Record<string, string>;
  body?: object;
  schema: T;
  failures: VendorFailures;
}

// One request to a vendor's API for a text body — a job's log (D163) —, reading only its tail: the
// credential's headers, the Accept the vendor answers text with, and how many bytes of the end to
// read (a suffix Range).
export interface VendorTextRequest {
  url: string;
  authHeaders: Record<string, string>;
  accept: string;
  tailBytes: number;
  // The statuses that say the body is empty, not that the request failed: none read, no failure.
  emptyStatuses: readonly number[];
  failures: VendorFailures;
}

// What a JSON request answered, with its headers: its body parsed, and the headers a vendor pages
// its lists by.
export interface VendorJsonAnswer<T> {
  body: T;
  headers: Headers;
}

// What a text request answered: the tail asked, as bytes — at most those asked, beginning on a
// character, for the reader to decode once —, and the whole resource's size in bytes, so the reader
// knows whether the tail is the whole of it.
export interface VendorTextResponse {
  tail: Buffer;
  totalBytes: number;
}
