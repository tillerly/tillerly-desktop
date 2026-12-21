import { describe, expect, test } from 'vitest';
import { nameOf, nameRefusalOf, takenNamesOf, type VariableTarget } from './variables';

// The rules of a variable on Settings › This machine (D206): the name refused and why, and the one just
// sent, never read as another's.

const ADD: VariableTarget = { kind: 'add' };
const CHANGE: VariableTarget = { kind: 'change', name: 'NPM_TOKEN' };
const NAMES = ['NPM_TOKEN'] as const;

describe('the name of a variable', () => {
  test.each([
    ['GCP_PROJECT', null],
    ['', 'invalid'],
    ['1ST', 'invalid'],
    ['WITH SPACE', 'invalid'],
    ['PATH', 'recorded'],
    ['TILLERLY_DATA_DIR', 'recorded'],
    ['NODE_OPTIONS', 'startChanging'],
    ['DYLD_INSERT_LIBRARIES', 'startChanging'],
    ['npm_config_prefix', 'startChanging'],
    ['JAVA_TOOL_OPTIONS', 'startChanging'],
    ['BASH_ENV', 'startChanging'],
    ['HTTPS_PROXY', null],
    ['SSL_CERT_FILE', null],
    ['NPM_TOKEN', 'taken'],
  ])('Given %s typed for a new variable, then its refusal is %s', (typed, refusal) => {
    expect(nameRefusalOf(ADD, typed, NAMES)).toBe(refusal);
  });

  test('Given a variable changed, then it keeps its own name, which is refused by nothing', () => {
    expect(nameOf(CHANGE, 'TYPED')).toBe('NPM_TOKEN');
    expect(nameRefusalOf(CHANGE, '', NAMES)).toBeNull();
    expect(nameOf(ADD, 'TYPED')).toBe('TYPED');
  });
});

describe('the names taken', () => {
  test('Given nothing sent, or a change that writes no variable, then every name the machine has is taken', () => {
    expect(takenNamesOf(NAMES, undefined)).toEqual(['NPM_TOKEN']);
    expect(takenNamesOf(NAMES, { kind: 'remove_variable', name: 'NPM_TOKEN' })).toEqual([
      'NPM_TOKEN',
    ]);
  });

  test('Given the variable just sent told by the machine before it answers, then it is not taken, and another is', () => {
    const sent = { kind: 'set_variable', name: 'GCP_PROJECT', value: 'acme' } as const;
    expect(takenNamesOf(['NPM_TOKEN', 'GCP_PROJECT'], sent)).toEqual(['NPM_TOKEN']);
  });
});
