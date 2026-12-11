import { describe, expect, test } from 'vitest';
import { isUnlisted, listedOf } from './selection';

const LIST = [{ id: 'a' }, { id: 'b' }];

describe('the record a detail pane shows', () => {
  test('Given an id, when the list is read, then it is the record of that id, else none', () => {
    expect(listedOf('b', LIST)).toBe(LIST[1]);
    expect(listedOf('gone', LIST)).toBeNull();
    expect(listedOf(null, LIST)).toBeNull();
  });

  test('Given a URL naming a record, when the list is read, then it is unlisted only once read and without it; none named is never', () => {
    expect(isUnlisted('gone', LIST)).toBe(true);
    expect(isUnlisted('a', LIST)).toBe(false);
    expect(isUnlisted('gone', undefined)).toBe(false);
    expect(isUnlisted(null, LIST)).toBe(false);
  });
});
