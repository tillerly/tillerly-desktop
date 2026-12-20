import { describe, expect, test } from 'vitest';
import { NULL_CHARACTER_REFUSED } from '../../src/common/common.constants';
import { NullCharacterUtils } from '../../src/common/utils/null-character.utils';

// Proves where `NullCharacterUtils` finds a null character (U+0000) in a request: in its target as a
// URL carries it, `%00` in either case, and in the texts and keys of its JSON body, the shallowest place
// by its path, in a time in proportion to the body's size; and nowhere in a request without one, a
// `\u0000` written out as text included.
const texts = new NullCharacterUtils();
const NUL = '\u0000';
// The character as JSON writes it.
const NUL_ESCAPED = '\\u0000';
// What a body of a million bytes may take to be read, at most: a reading in proportion to its size
// takes tens of milliseconds.
const DENSE_BODY_BOUND_MS = 500;

const targetPathsOf = (target: string) => texts.targetIssuesOf(target).map(({ path }) => path);
const bodyPathsOf = (body: unknown) => texts.bodyIssuesOf(body).map(({ path }) => path);

describe('NullCharacterUtils.targetIssuesOf', () => {
  test('Given a target holding %00 in its path or its query, in either case, when it is read, then it is one issue naming no field, with the refusal', () => {
    expect(texts.targetIssuesOf('/api/tenants/t/plans/%00')).toEqual([
      { path: '', message: NULL_CHARACTER_REFUSED },
    ]);
    expect(targetPathsOf('/api/tenants/t/runs?before=a%00b')).toEqual(['']);
  });

  test('Given a target without one — a %20, a %2500 that decodes to the text %00 — when it is read, then there is no issue', () => {
    expect(targetPathsOf('/api/tenants/t/plans/x?q=%2500%20')).toEqual([]);
  });
});

describe('NullCharacterUtils.bodyIssuesOf', () => {
  test('Given a body holding a null character in a text, a list and a key, when it is read, then it is one issue naming the shallowest place, with the refusal', () => {
    const body = {
      items: [{ title: 'kept' }, { title: `${NUL}` }],
      env: { [`KEY${NUL}`]: 'value' },
      name: `Mi${NUL}ne`,
      count: 3,
      done: false,
      none: null,
    };

    expect(texts.bodyIssuesOf(body)).toEqual([{ path: 'env', message: NULL_CHARACTER_REFUSED }]);
  });

  test('Given a body holding one only in a list or only in a key, when it is read, then the issue names the item by its path, the key by the object holding it', () => {
    expect(bodyPathsOf({ items: [{ title: 'kept' }, { title: `${NUL}` }] })).toEqual([
      'items.1.title',
    ]);
    expect(bodyPathsOf({ env: { [`KEY${NUL}`]: 'value' } })).toEqual(['env']);
  });

  test('Given an own `__proto__` key, as JSON.parse keeps it, when it is read, then what it holds is read as any other key’s', () => {
    const body = JSON.parse(`{"__proto__":{"a":"x${NUL_ESCAPED}y"}}`) as unknown;

    expect(bodyPathsOf(body)).toEqual(['__proto__.a']);
  });

  test('Given values outside JSON — a date, a map holding one, a big integer — beside a text holding one, when it is read, then they hold nothing and the text is found', () => {
    const body = { when: new Date(0), map: new Map([['k', NUL]]), big: 1n, name: `a${NUL}` };

    expect(bodyPathsOf(body)).toEqual(['name']);
    expect(bodyPathsOf(new Map([['k', NUL]]))).toEqual([]);
  });

  test('Given a body nested a hundred thousand deep, as body-parser takes it, when it is read, then it is read whole without overflowing: the character at its bottom is found', () => {
    const depth = 100_000;
    const nested = JSON.parse(
      `${'['.repeat(depth)}"${NUL_ESCAPED}"${']'.repeat(depth)}`,
    ) as unknown;

    expect(bodyPathsOf(nested)).toEqual([Array.from({ length: depth }, () => '0').join('.')]);
  });

  // Read a place for each, these took seconds: 110,000 of them about 4.8 s, 30,000 keys nested about
  // 6 s and 900 million characters of paths.
  test.each([
    ['110,000 texts of a list, each the character alone', JSON.stringify(Array(110_000).fill(NUL))],
    [
      '30,000 objects nested, each by a key that is the character',
      `${`{"${NUL_ESCAPED}":`.repeat(30_000)}1${'}'.repeat(30_000)}`,
    ],
  ])(
    'Given a body of under a million bytes holding it in every place — %s —, when it is read, then it is refused at the first, well within the time bound',
    (_, json) => {
      const body = JSON.parse(json) as unknown;

      const started = performance.now();
      const paths = bodyPathsOf(body);

      expect(performance.now() - started).toBeLessThan(DENSE_BODY_BOUND_MS);
      expect(paths).toHaveLength(1);
    },
  );

  test('Given a body of a text alone holding one, when it is read, then it is one issue naming no field', () => {
    expect(bodyPathsOf(`a${NUL}`)).toEqual(['']);
  });

  test('Given a body without one — `\\u0000` written out as text — or no body at all, when it is read, then there is no issue', () => {
    expect(bodyPathsOf({ text: '\\u0000', list: ['a', 1, true] })).toEqual([]);
    expect(bodyPathsOf(undefined)).toEqual([]);
  });
});
