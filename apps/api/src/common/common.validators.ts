import { z } from 'zod';
import { MAX_PAGE_SIZE } from './common.constants';

export const stringArraySchema = z.array(z.string());

export const healthStatusSchema = z.enum(['unknown', 'ok', 'error']);

// The long lists of the dashboard load by pages, newest first: a page names the last item it holds,
// and the next page starts after it. Rows added meanwhile arrive on the first page.
export const pageQuerySchema = z.object({
  before: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).optional(),
});

// One reason the pipe refused a request: where, and which rule.
export const requestIssueSchema = z.object({ path: z.string(), message: z.string() });

// What every refusal answers, over HTTP: its code, which the dashboard translates, and an English
// sentence (the domain exception filter).
export const errorAnswerSchema = z.object({
  code: z.string(),
  message: z.string(),
  issues: z.array(requestIssueSchema).optional(),
});

// What a caught failure is, without what it says (ErrorUtils.kindOf): its class and its code — an SMTP
// server's (EENVELOPE, EAUTH), PostgreSQL's through Prisma (P2002) —, never its message, which may carry
// an address or a secret. Each field falls back: a failure of any shape is read.
export const errorKindSchema = z.object({
  name: z.string().catch('Error'),
  code: z.union([z.string(), z.number()]).transform(String).catch(''),
});

// A page of a long list, of the items' schema (pageQuerySchema): its items, and the cursor of the next
// page — null on the last one. A factory, as a schema of zod is generic only through a function.
export const pageSchemaOf = <Item extends z.ZodType>(item: Item) =>
  z.object({ items: z.array(item), next: z.string().nullable() });

// A query flag: the dashboard sends ?open=true.
export const booleanFlagSchema = z.enum(['true', 'false']);

// An id in a path: the routes take the row's id as it is, the database refuses what does not exist.
// Bounded, as a refusal names it back.
export const idParamSchema = z.string().min(1).max(128);

// One place of a JSON body as NullCharacterUtils reads it, a level at a time: a text, a value that
// holds no text, or a list or an object whose items it reads in their turn — never by recursion, which
// a body nested deep overflows. Each value of JSON is one of its options, so that a body of a million
// bytes is read without a refusal built for each of its numbers, the cost of a union none matches.
export const jsonLevelSchema = z.union([
  z.string(),
  z.number(),
  z.array(z.unknown()),
  z.record(z.string(), z.unknown()),
  z.boolean(),
  z.null(),
  z.undefined(),
]);

// What body-parser throws before any route runs: an http-errors error with its 4xx status (a
// body over the size limit is 413), which is neither an HttpException nor a DomainError.
export const parserErrorSchema = z.object({
  status: z.number().int().min(400).max(499),
  message: z.string(),
});

// How a span of days is grouped on a chart (Outcomes): by day, by week from its Monday, by
// month — the names PostgreSQL's date_trunc takes.
export const periodBucketSchema = z.enum(['day', 'week', 'month']);

// A day as a calendar names it, in no time zone: `2026-11-19`.
export const calendarDaySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((day) => new Date(`${day}T00:00:00Z`).toISOString().startsWith(day), 'not a day');

// A time zone of the IANA database (Europe/Rome), as a browser names its own.
export const timeZoneSchema = z
  .string()
  .min(1)
  .max(64)
  .refine(
    (zone) => Intl.supportedValuesOf('timeZone').includes(zone) || zone === 'UTC',
    'not an IANA time zone',
  );
