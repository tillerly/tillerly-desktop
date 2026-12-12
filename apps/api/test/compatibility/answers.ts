import { join } from 'node:path';
import { ANSWERS } from '../../src/answers.constants';
import { errorAnswerSchema } from '../../src/common/common.validators';
import {
  answersReader,
  type MetAnswer,
  type VersionAnswers,
} from '../../../../scripts/answers.mjs';

// Where the contracts of each published Tillerly Desktop are taken out of git: in the API's folder,
// so that they import the repository's zod, and outside `test/`, which the typecheck reads. Ignored by
// git and by Prettier.
const PUBLISHED_FOLDER = join(__dirname, '..', '..', '.published-desktops');

// The answers the dashboard reads, read as today's dashboard and each published one does (D177):
// the reader both kinds of test share (scripts/answers.mjs).
const READER = answersReader({
  answers: ANSWERS,
  refusal: errorAnswerSchema,
  folder: PUBLISHED_FOLDER,
});

// The answers the dashboard reads, for the API's integration tests: every published Tillerly
// Desktop's table, and an answer parsed as today's dashboard and each supported version read it
// (D177) — the reader the end-to-end tests share (scripts/answers.mjs).
//
// Every published Tillerly Desktop (desktop-v*), each with its table: none where git has no such tag.
export const publishedAnswers = (): Promise<VersionAnswers[]> => READER.published();

// The answer of a route the dashboard reads, read as every supported version reads it: a field
// removed or changed under a version that reads it, or a 2xx that is not JSON, fails the test
// that called the route, naming the route, the status and the version.
export const parseAnswer = async (door: string, answer: MetAnswer): Promise<void> => {
  const misread = await READER.misreadOf(door, answer);
  if (misread.length > 0) {
    throw new Error(
      misread
        .map(
          ({ status, version, issues }) =>
            `${door} answered ${status} what the dashboard cannot read (${version}):\n${issues}`,
        )
        .join('\n'),
    );
  }
};
