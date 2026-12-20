import type { z } from 'zod';
import type {
  errorAnswerSchema,
  healthStatusSchema,
  jsonLevelSchema,
  pageQuerySchema,
  pageSchemaOf,
  periodBucketSchema,
  requestIssueSchema,
} from './common.validators';

// What kind of refusal a domain error is. Only the exception filter knows what that is in HTTP.
export type DomainErrorKind =
  'not_found' | 'conflict' | 'rejected' | 'forbidden' | 'unauthenticated' | 'too_many' | 'busy';

// A value as a jsonb column holds it, parsed by the database: Prisma's JsonValue, named here so that a
// contract file never imports Prisma.
export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [Key in string]?: JsonValue };

// An object less its fields that are null or undefined (OptionalUtils.presentFields).
export type PresentFields<T> = { [K in keyof T]?: NonNullable<T[K]> };

export type PageQuery = z.infer<typeof pageQuerySchema>;

// A page of a long list (pageSchemaOf), of items of type T.
export type Page<T> = z.infer<ReturnType<typeof pageSchemaOf<z.ZodType<T>>>>;

// The last check of something the agents depend on: a harness, a connector, a credential.
export type HealthStatus = z.infer<typeof healthStatusSchema>;

// How the hash of a secret is written in its rows (SecretTokenUtils.hashOf).
export type SecretHashEncoding = 'hex' | 'base64url';

// How a span of days is grouped (Outcomes).
export type PeriodBucket = z.infer<typeof periodBucketSchema>;

// The period a fact falls in: the one asked, or the one of the same length just before it.
export type PeriodName = 'current' | 'previous';

// One reason the pipe refused a request (requestIssueSchema).
export type RequestIssue = z.infer<typeof requestIssueSchema>;

// One place of a JSON body, read a level at a time (jsonLevelSchema).
export type JsonLevel = z.infer<typeof jsonLevelSchema>;

// What every refusal answers, over HTTP (errorAnswerSchema).
export type ErrorAnswer = z.infer<typeof errorAnswerSchema>;
