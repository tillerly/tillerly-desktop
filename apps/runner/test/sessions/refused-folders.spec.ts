import { describe, expect, test } from 'vitest';
import {
  AllowedLinkInCache,
  LinkToOutsideFolder,
  LinkToUnreadFile,
  UnlistedWorkingFolder,
} from '../../src/sessions/sessions.errors';
import { RefusedFoldersUtils } from '../../src/sessions/utils/refused-folders.utils';
import { refusedFoldersSchema } from '../../src/protocol/sandbox/sandbox.validators';

// RefusedFoldersUtils: what of a session's refusals its person may allow from its page (D206) — the link
// that leads out, by itself, and the tools' folders of code —, and how the API reads them of a result.
const refused = new RefusedFoldersUtils();
const LINK = '/Users/ada/shop/shared';

describe('the folders a session was refused', () => {
  test('Given a link that leads out of the working folders, then it is named by its own path', () => {
    expect(refused.ofFailure(new LinkToOutsideFolder(LINK))).toEqual([
      { kind: 'link', path: LINK },
    ]);
  });

  test.each([
    ['a link to what no session reads', new LinkToUnreadFile(LINK)],
    ['an allowed link that lands in a cache', new AllowedLinkInCache(LINK)],
    ['a folder it cannot list', new UnlistedWorkingFolder(LINK)],
    ['any other failure', new Error(`${LINK} failed`)],
  ])('Given %s, then there is nothing to allow', (_label, failure) => {
    expect(refused.ofFailure(failure)).toEqual([]);
  });

  test('Given the folders its log was given a hint for, then each is a cache', () => {
    expect(refused.ofCaches(['/Users/ada/.m2/repository'])).toEqual([
      { kind: 'cache', path: '/Users/ada/.m2/repository' },
    ]);
  });
});

describe('the refused folders as a result carries them', () => {
  test.each([
    ['none sent, by an older Runner', undefined],
    ['a path that is not whole', [{ kind: 'link', path: 'shared' }]],
    ['a kind the API does not know', [{ kind: 'socket', path: LINK }]],
    ['more than a run keeps', Array.from({ length: 21 }, () => ({ kind: 'link', path: LINK }))],
  ])('Given %s, then there is none, and the result is read all the same', (_label, sent) => {
    expect(refusedFoldersSchema.parse(sent)).toEqual([]);
  });
});
