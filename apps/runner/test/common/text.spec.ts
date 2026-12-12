import { describe, expect, test } from 'vitest';
import { TextUtils } from '../../src/common/utils/text.utils';

// TextUtils: a text within the bound answered whole, one over it ending with the marker within the
// bound; the first line that says something, trimmed, or empty when none does.

const text = new TextUtils();

describe('TextUtils.cut', () => {
  test('Given a text within the bound, when it is cut, then it is answered whole', () => {
    expect(text.cut('abc', 3)).toBe('abc');
  });

  test('Given a text over the bound, when it is cut, then it ends with the marker, within the bound', () => {
    const cut = text.cut('abcdef', 4);

    expect(cut).toBe('abc…');
    expect(cut).toHaveLength(4);
  });
});

describe('TextUtils.firstLine', () => {
  test('Given lines with blank ones first, when its first line is read, then it is the first that says something, trimmed', () => {
    expect(text.firstLine('\n   \n  fatal: not a git repository  \nhint: …\n')).toBe(
      'fatal: not a git repository',
    );
  });

  test('Given a text that says nothing, when its first line is read, then it is empty', () => {
    expect(text.firstLine('  \n\n')).toBe('');
  });
});
