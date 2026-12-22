import { PUBLISHED_FOLDER } from './published-folder';
import { ANSWERS } from '../../src/answers.constants';
import { errorAnswerSchema } from '../../src/common/common.validators';
import {
  answersReader,
  type MetAnswer,
  type VersionAnswers,
} from '../../../../scripts/answers.mjs';

// The answers the dashboard reads, read as today's dashboard and each published one does (D177):
// the reader both kinds of test share (scripts/answers.mjs), the versions taken out once by the run's
// setup (global-setup.ts) before its workers read them at once.
const READER = answersReader({
  answers: ANSWERS,
  refusal: errorAnswerSchema,
  folder: PUBLISHED_FOLDER,
  takenOut: true,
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
