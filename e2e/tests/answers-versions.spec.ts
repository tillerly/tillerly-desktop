import { join } from 'node:path';
import { ANSWERS } from '@tillerly/contracts/answers.constants';
import { errorAnswerSchema } from '@tillerly/contracts/common/common.validators';
import { answersReader } from '../../scripts/answers.mjs';
import { expect, test } from './support/answers';

// The path every end-to-end test reads a published version's answers by (support/answers.ts), run
// with HEAD in a tag's place, as Playwright loads it: no tag desktop-v* exists, and none is made.
// No page: it proves the reader, whose answers every other spec reads.
const reader = answersReader({
  answers: ANSWERS,
  refusal: errorAnswerSchema,
  folder: join(__dirname, '..', '.stack', 'published-desktops'),
  tags: () => ['HEAD'],
});

test.describe('A published version of the dashboard, HEAD in a tag’s place', () => {
  test('Given HEAD as the one published version, when an answer is read, then each route of its table is one of today’s, and an answer missing a field is refused by both versions', async () => {
    const published = await reader.published();

    expect(published.map(({ version }) => version)).toStrictEqual(['HEAD']);
    // A table changes by addition only (D173): today's may hold more until its change is committed.
    const routes = Object.keys(published[0]?.answers ?? {});
    expect(routes.length).toBeGreaterThan(0);
    expect(routes.filter((route) => !Object.keys(ANSWERS).includes(route))).toStrictEqual([]);
    const misread = await reader.misreadOf('GET /api/me', {
      status: 200,
      json: true,
      body: { member: null },
    });
    expect(misread.map(({ version }) => version)).toStrictEqual(['today', 'HEAD']);
  });
});
