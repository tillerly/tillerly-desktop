import { describe, expect, test } from 'vitest';
import { LANGUAGES, resources } from './resources';

// The dashboard's bundles: every language has exactly the keys of the English one, plural forms
// included — today, English against itself.

type Bundle = { readonly [key: string]: string | Bundle };

// Every key of a bundle, nested ones as a.b.c, plural forms included.
const keysOf = (bundle: Bundle, prefix = ''): string[] =>
  Object.entries(bundle).flatMap(([key, value]) =>
    typeof value === 'string' ? [`${prefix}${key}`] : keysOf(value, `${prefix}${key}.`),
  );

describe('the translation bundles', () => {
  test('Given every language, when its keys are listed, then they are exactly the English ones', () => {
    // given
    const english = keysOf(resources.en as Bundle).sort();

    // when
    const others = LANGUAGES.map((language) => ({
      language,
      keys: keysOf(resources[language] as Bundle).sort(),
    }));

    // then
    for (const { keys } of others) {
      expect(keys).toEqual(english);
    }
  });
});
