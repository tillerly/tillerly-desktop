/**
 * How a test reads what the API answers on a route the dashboard reads (D177; one helper for
 * both kinds of test): the API's integration tests (apps/api/test/compatibility/answers.ts) and
 * the end-to-end tests (e2e/tests/support/answers.ts) each make a reader of the table of answers
 * (apps/api/src/answers.constants.ts) and of the schema of a refusal, which they import by their own
 * paths — the end-to-end tests may import nothing of apps/ but the contracts.
 *
 * A reader names the route of a request, and says what each supported version of the dashboard cannot
 * read of an answer: today's table, then the table of each published Tillerly Desktop (desktop-v*,
 * published-contracts.mjs), read once. An answer of a route a version reads is read with the route's
 * schema; a refusal (400 or more) with the refusal's; an answer of no body (204) is not read; a 2xx that
 * is not JSON is a misread. No import.meta here: Playwright reads this file as CommonJS.
 */
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import { answersFileOf, answersPathOf, publishedDesktops } from './published-contracts.mjs';

// A route's parameter, as Nest declares it (`:id`), and what it matches in a path.
const PARAMETER = /:[A-Za-z]+/g;
const SEGMENT = '[^/]+';
const NO_BODY = 204;
const REFUSED_FROM = 400;
// A success: what a 2xx that is not JSON is refused for; a redirect or a 304 is not one.
const SUCCESS_BELOW = 300;
const TODAY = 'today';
const JSON_TYPE = 'application/json';
// What a 2xx that is not JSON is, said as zod says the rest.
const NOT_JSON = 'the answer is not JSON';

// What a version's table of answers is, read: the module of its answers.constants.ts.
const answersModuleSchema = z.object({
  ANSWERS: z.record(z.string(), z.instanceof(z.ZodType)),
});

// How a test reads what the API answers on a route the dashboard reads (D177), one reader for the
// API's integration tests and the end-to-end tests: an answer as a test met it, the route of a
// request, and what each supported version of the dashboard cannot read of it.
//
// An answer as a test met it, its body read as the reader reads it: JSON when it says so and has a
// body — the one rule both kinds of test read an answer by —, its text else.
export const metAnswerOf = (status, contentType, text) => {
  const json = contentType.includes(JSON_TYPE) && text !== '';
  return { status, json, body: json ? JSON.parse(text) : text };
};

// The routes of a table, each matched by its method and its path; the one with fewest parameters
// first, so that /api/runs/costs is not read as /api/runs/:id.
export const doorPatternsOf = (answers) =>
  Object.keys(answers)
    .map((door) => {
      const [method, path] = door.split(' ');
      return {
        door,
        method,
        path: new RegExp(`^${path.replace(PARAMETER, SEGMENT)}$`),
        parameters: (path.match(PARAMETER) ?? []).length,
      };
    })
    .sort((first, second) => first.parameters - second.parameters);

// The route of a request, as the table names it — a route of the work by its path under the tenant
// (D174); null for one it does not name.
export const doorOf = (patterns, method, pathname) =>
  patterns.find((pattern) => pattern.method === method && pattern.path.test(pathname))?.door ??
  null;

const versionAnswersOf = async (tag, folder, takenOut) => {
  const file = (takenOut ? answersPathOf : answersFileOf)(tag, folder);
  if (file === null) return [];
  const loaded = await import(pathToFileURL(file).href);
  return [{ version: tag, answers: answersModuleSchema.parse(loaded).ANSWERS }];
};

// The schema a version reads an answer with: none for a route it does not read, the refusal's at 400
// or more, the route's own else.
const schemaOf = (answers, refusal, door, status) => {
  const own = Object.hasOwn(answers, door) ? answers[door] : undefined;
  if (own === undefined) return null;
  return status >= REFUSED_FROM ? refusal : own;
};

// What one version cannot read of an answer: its issues, or null when it reads it whole or does not
// read it.
const issuesOf = (schema, { status, json, body }) => {
  if (schema === null) return null;
  if (!json) return status < SUCCESS_BELOW ? NOT_JSON : null;
  const parsed = schema.safeParse(body);
  return parsed.success ? null : z.prettifyError(parsed.error);
};

// A reader of the answers of one table: { answers, refusal, folder, tags, takenOut } — the table, the
// schema of a refusal, where the published versions are taken out of git, which tags (every
// desktop-v* by default; a test gives HEAD in a tag's place, so that the path runs with no tag made),
// and whether a setup took them out already (the API's tests, whose workers run at once: each reads,
// none takes out).
export const answersReader = ({
  answers,
  refusal,
  folder,
  tags = publishedDesktops,
  takenOut = false,
}) => {
  const patterns = doorPatternsOf(answers);
  let versions;
  const supported = () => {
    versions ??= Promise.all(tags().map((tag) => versionAnswersOf(tag, folder, takenOut))).then(
      (lists) => [{ version: TODAY, answers }].concat(lists.flat()),
    );
    return versions;
  };
  return {
    doorOf: (method, pathname) => doorOf(patterns, method, pathname),
    published: () => supported().then((all) => all.slice(1)),
    misreadOf: async (door, answer) =>
      answer.status === NO_BODY
        ? []
        : (await supported()).flatMap((version) => {
            const issues = issuesOf(
              schemaOf(version.answers, refusal, door, answer.status),
              answer,
            );
            return issues === null
              ? []
              : [{ door, status: answer.status, version: version.version, issues }];
          }),
  };
};
