import { describe, expect, test } from 'vitest';
import { HeardCommentsUtils } from '../../src/connectors/vendors/utils/heard-comments.utils';

// The comments of a pull request Tillerly hears (D212), whatever the code host: everyone's in a private
// repository, where nobody is asked about; in a public one, those of who may write in it, each author
// asked about once; and a question that fails, which fails the read.

interface Written {
  id: number;
  by: string | null;
}

const heard = new HeardCommentsUtils();
const written: readonly Written[] = [
  { id: 1, by: 'writer' },
  { id: 2, by: 'stranger' },
  { id: 3, by: 'writer' },
  { id: 4, by: null },
];

// What is read, and who was asked about.
const readOf = async (comments: readonly Written[], isPublic: boolean) => {
  const asked: string[] = [];
  const kept = await heard.of({
    comments,
    authorOf: ({ by }) => by,
    isPublic: () => Promise.resolve(isPublic),
    mayWrite: (author) => {
      asked.push(author);
      return Promise.resolve(author === 'writer');
    },
  });
  return { ids: kept.map(({ id }) => id), asked };
};

describe('HeardCommentsUtils: whose comments are heard', () => {
  test('Given a private repository, when its comments are read, then every one is heard, and nobody is asked about', async () => {
    expect(await readOf(written, false)).toEqual({ ids: [1, 2, 3, 4], asked: [] });
  });

  test('Given a public repository, when its comments are read, then only those of who may write are heard, in their order, each author asked about once and one not named never', async () => {
    expect(await readOf(written, true)).toEqual({ ids: [1, 3], asked: ['writer', 'stranger'] });
  });

  test('Given no comment, when they are read, then whether the repository is public is not asked', async () => {
    const kept = await heard.of<Written>({
      comments: [],
      authorOf: ({ by }) => by,
      isPublic: () => Promise.reject(new Error('asked')),
      mayWrite: () => Promise.reject(new Error('asked')),
    });

    expect(kept).toEqual([]);
  });

  test.each([
    ['whether the repository is public', true],
    ['what an author may do', false],
  ])(
    'Given a code host that cannot say %s, when the comments are read, then the read fails',
    async (_case, onPublic) => {
      const unreachable = () => Promise.reject(new Error('not reachable'));

      await expect(
        heard.of({
          comments: written,
          authorOf: ({ by }) => by,
          isPublic: onPublic ? unreachable : () => Promise.resolve(true),
          mayWrite: unreachable,
        }),
      ).rejects.toThrow('not reachable');
    },
  );
});
