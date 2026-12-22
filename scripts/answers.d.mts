// The types of answers.mjs, for the tests that import it in TypeScript.
import type { z } from 'zod';

// The routes one version of the dashboard reads, and the schema of the answer of each.
export interface VersionAnswers {
  version: string;
  answers: Record<string, z.ZodType>;
}

// A route of a table, matched by its method and its path; its parameters counted, as the most literal
// route is tried first.
export interface DoorPattern {
  door: string;
  method: string;
  path: RegExp;
  parameters: number;
}

// An answer as a test met it: its status, whether its body is JSON, and that body.
export interface MetAnswer {
  status: number;
  json: boolean;
  body: unknown;
}

// An answer a version of the dashboard could not read: its route, its status, and where it differs.
export interface AnswerMisread {
  door: string;
  status: number;
  version: string;
  issues: string;
}

export interface AnswersReader {
  doorOf: (method: string, pathname: string) => string | null;
  published: () => Promise<VersionAnswers[]>;
  misreadOf: (door: string, answer: MetAnswer) => Promise<AnswerMisread[]>;
}

export declare const metAnswerOf: (status: number, contentType: string, text: string) => MetAnswer;

export declare const doorPatternsOf: (answers: Record<string, z.ZodType>) => DoorPattern[];

export declare const doorOf: (
  patterns: DoorPattern[],
  method: string,
  pathname: string,
) => string | null;

export declare const answersReader: (setup: {
  answers: Record<string, z.ZodType>;
  refusal: z.ZodType;
  folder: string;
  // The tags whose tables are read: every desktop-v* by default; a test gives ['HEAD'] to try the
  // path with no tag.
  tags?: () => string[];
  // Whether a setup took the versions out already (publishedDesktopsTakenOut): read, never taken out.
  takenOut?: boolean;
}) => AnswersReader;
