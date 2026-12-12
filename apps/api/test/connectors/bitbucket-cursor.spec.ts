import { describe, expect, test } from 'vitest';
import { BitbucketCursorUtils } from '../../src/providers/atlassian/code-host/utils/bitbucket-cursor.utils';

// BitbucketCursorUtils: a comment's cursor is its time and its id; a cursor, a bare id and one with
// no time read as their id, none, empty, junk, a negative or a fractional id as none; the newest is
// the highest id whatever its time; a page cursor is its page, else the first; the next cursor is
// the next page, none on the last.

const cursors = new BitbucketCursorUtils();

describe('BitbucketCursorUtils, the cursors of a comment', () => {
  test('Given a comment, when its cursor is written, then it is its creation time and its id', () => {
    expect(cursors.ofComment({ id: 42, created_on: '2026-11-10T09:00:00Z' })).toBe(
      '2026-11-10T09:00:00Z|42',
    );
  });

  test.each([
    ['a cursor', '2026-11-10T09:00:00Z|42', 42],
    ['a bare id, what a ticket or a resolver held before', '42', 42],
    ['a cursor of a comment with no creation time', '|42', 42],
  ])('Given %s, when its id is read, then it is the id', (_case, cursor, id) => {
    expect(cursors.commentIdOf(cursor)).toBe(id);
  });

  test.each([
    ['none', null],
    ['an empty value', ''],
    ['junk', 'not a cursor'],
    ['a time with junk for an id', '2026-11-10T09:00:00Z|abc'],
    ['a negative id', '-3'],
    ['a fraction', '4.5'],
  ])('Given %s, when its id is read, then it is no comment', (_case, cursor) => {
    expect(cursors.commentIdOf(cursor)).toBe(0);
  });

  test('Given cursors and bare ids, when the newest is asked, then it is the one of the highest id, whatever its time says', () => {
    expect(
      cursors.newest(['2026-11-10T09:00:00Z|7', '12', null, '2026-11-01T09:00:00Z|9', 'junk']),
    ).toBe('12');
    expect(cursors.newest(['2026-11-01T09:00:00Z|30', '12'])).toBe('2026-11-01T09:00:00Z|30');
  });

  test.each([
    ['no cursor', []],
    ['only values that are no cursor', [null, 'junk', '']],
  ])('Given %s, when the newest is asked, then there is none', (_case, values) => {
    expect(cursors.newest(values)).toBeNull();
  });
});

describe('BitbucketCursorUtils, the cursors of a page', () => {
  test.each([
    ['no cursor', null, 1],
    ['the cursor of the third page', '3', 3],
    ['the cursor of the first page', '1', 1],
    ['a value that is no page', 'junk', 1],
    ['a page before the first', '0', 1],
  ])(
    'Given %s, when its page is read, then it is the page it names, else the first',
    (_case, cursor, page) => {
      expect(cursors.pageOf(cursor)).toBe(page);
    },
  );

  test('Given a page Bitbucket says has a next one, when its next cursor is asked, then it is the next page; with none, there is no cursor', () => {
    expect(cursors.nextOf(2, 'https://api.bitbucket.org/2.0/x?page=3')).toBe('3');
    expect(cursors.nextOf(2, undefined)).toBeNull();
  });
});
