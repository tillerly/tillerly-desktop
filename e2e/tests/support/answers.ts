import { test as base, type BrowserContext, type Response } from '@playwright/test';
import { join } from 'node:path';
import { DASHBOARD_URL } from '../../stack/stack.constants';
import { ANSWERS } from '@tillerly/contracts/answers.constants';
import { errorAnswerSchema } from '@tillerly/contracts/common/common.validators';
import {
  answersReader,
  metAnswerOf,
  type AnswerMisread,
  type MetAnswer,
} from '../../../scripts/answers.mjs';

// Every answer of the API a test's pages read is parsed with the schema of its route — today's, and
// each published Tillerly Desktop's (desktop-v*) — and the test fails, as it ends, on one the dashboard
// could not read (D177). The dashboard itself parses nothing: what it reads is what the API
// answers, and this is where a field removed or changed under a version that reads it shows.
// Specs take `test` and `expect` from here instead of @playwright/test.

// Where the contracts of each published version are taken out of git: in the stack's folder, which
// git and Prettier ignore.
const PUBLISHED_FOLDER = join(__dirname, '..', '..', '.stack', 'published-desktops');
const API_PREFIX = '/api/';
// The dashboard's origin, which calls the API through its proxy (D106).
const DASHBOARD_ORIGIN = new URL(DASHBOARD_URL).origin;
const BODY_WAIT_MS = 5_000;

// The answers the dashboard reads, read as today's dashboard and each published one does: the reader
// both kinds of test share (scripts/answers.mjs).
const READER = answersReader({
  answers: ANSWERS,
  refusal: errorAnswerSchema,
  folder: PUBLISHED_FOLDER,
});

// The test and expect every spec takes: each answer of the API its pages read is parsed with its
// route's schema, today's and each published Tillerly Desktop's (D177), and the test fails as it
// ends on one the dashboard could not read; and the route of a request, as the table names it.
//
// The route of a request the dashboard makes, as the table names it; null for one it does not read.
export const doorOf = (method: string, pathname: string): string | null =>
  READER.doorOf(method, pathname);

// What each version cannot read of an answer: none when every version reads it whole.
export const misreadOf = (door: string, answer: MetAnswer): Promise<AnswerMisread[]> =>
  READER.misreadOf(door, answer);

// The body of an answer, asked for as it arrives: Playwright has none once the page navigated away,
// and waits until the context closes for one the dashboard abandoned — a query cancelled as its page
// changed —, which would hold a test for its whole timeout. Either is an answer the dashboard did not
// read: null, after BODY_WAIT_MS at most.
const bodyOf = (response: Response): Promise<string | null> => {
  const waited = new Promise<null>((resolve) => setTimeout(resolve, BODY_WAIT_MS, null).unref());
  const read = response.text().catch(() => null);
  return Promise.race([read, waited]);
};

// The route of an answer of the API the dashboard reads; null for one of another origin (a vendor's
// fake, an asset) or of a route the table does not name.
const doorOfAnswer = (response: Response): string | null => {
  const { origin, pathname } = new URL(response.url());
  return origin === DASHBOARD_ORIGIN && pathname.startsWith(API_PREFIX)
    ? doorOf(response.request().method(), pathname)
    : null;
};

// What the dashboard could not read of one answer of the API: none for an answer it does not read or
// whose body it never had. Its body is read as the reader reads it (metAnswerOf: a 2xx that is not
// JSON is a misread); a body that does not parse, or a published version that cannot be read,
// is a misread too, named by its route — never a rejection left to the worker.
const misreadAnswerOf = (response: Response): Promise<AnswerMisread[]> => {
  const door = doorOfAnswer(response);
  if (door === null) return Promise.resolve([]);
  const status = response.status();
  const contentType = response.headers()['content-type'] ?? '';
  return bodyOf(response)
    .then((text) => (text === null ? [] : misreadOf(door, metAnswerOf(status, contentType, text))))
    .catch((error: unknown) => [{ door, status, version: 'any', issues: String(error) }]);
};

// The misread of every answer a test's contexts read, by the test's id: its page's context's, and
// those of every context it opens (filmedContext).
const READS = new Map<string, Promise<AnswerMisread[]>[]>();

// Parses every answer a context of the running test reads. A context opened outside a test of this
// file's `test` — a beforeAll, Playwright's own `test` — would be read by nobody: it is refused.
export const watchAnswers = (context: BrowserContext): void => {
  const reads = READS.get(base.info().testId);
  if (reads === undefined) {
    throw new Error('Answers are watched only inside a test of support/answers.ts (D177)');
  }
  context.on('response', (response) => reads.push(misreadAnswerOf(response)));
};

const describeMisread = ({ door, status, version, issues }: AnswerMisread): string =>
  `${door} answered ${status} what ${version} cannot read:\n${issues}`;

// Playwright's test, each one's answers parsed as its pages read them, and refused as it ends.
export const test = base.extend<{ answersRead: void }>({
  answersRead: [
    async ({ context }, use, testInfo) => {
      READS.set(testInfo.testId, []);
      watchAnswers(context);
      await use();
      const misread = (await Promise.all(READS.get(testInfo.testId) ?? [])).flat();
      READS.delete(testInfo.testId);
      base.expect(misread.map(describeMisread), 'answers the dashboard cannot read').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
