import { describe, expect, test } from 'vitest';
import { RepositoryNameUtils } from '../../src/projects/utils/repository-name.utils';

// `RepositoryNameUtils.shortNameOf`, a repository's name in a ticket summary: a repository named
// after its owner loses `<owner>-`, a folder of it too, ignoring case; a name not starting with its
// owner, a repository with no code host repository, and a name that is only `<owner>-` are kept.
const names = new RepositoryNameUtils();

describe('RepositoryNameUtils.shortNameOf', () => {
  test('Given a repository named after its owner, when shortened, then the owner and its dash are dropped', () => {
    expect(
      names.shortNameOf({ name: 'acme-checkout-api', codeHostRepo: 'acme/acme-checkout-api' }),
    ).toBe('checkout-api');
  });

  test('Given a folder of a repository named after its owner, when shortened, then the folder loses the owner too', () => {
    expect(
      names.shortNameOf({ name: 'Acme-checkout-api-2', codeHostRepo: 'acme/acme-checkout-api' }),
    ).toBe('checkout-api-2');
  });

  test('Given a repository whose name does not start with its owner, when shortened, then it is kept', () => {
    expect(names.shortNameOf({ name: 'qa-acme-tests', codeHostRepo: 'acme/qa-acme-tests' })).toBe(
      'qa-acme-tests',
    );
  });

  test('Given a repository with no code host, when shortened, then it is kept', () => {
    expect(names.shortNameOf({ name: 'acme-checkout-api', codeHostRepo: null })).toBe(
      'acme-checkout-api',
    );
  });

  test('Given a repository named only after its owner and a dash, when shortened, then it is kept', () => {
    expect(names.shortNameOf({ name: 'acme-', codeHostRepo: 'acme/acme-' })).toBe('acme-');
  });
});
