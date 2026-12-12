import { describe, expect, test } from 'vitest';
import { PAIRING_CODE_ALPHABET } from '../../src/runners/runners.constants';
import { RunnerSecretsUtils } from '../../src/runners/utils/runner-secrets.utils';
import { TEST_TOKEN_KEY, testSecretTokens } from '../common/test-config';

// RunnerSecretsUtils (D75): a new pairing code is two groups of Crockford base32 and reads back
// to its characters; one typed in lower case, without its dash, with spaces, with an O, I or L
// reads as the code; too short, too long, a U or a symbol is none; a secret's hash is stable and
// not the secret.

const secrets = new RunnerSecretsUtils(testSecretTokens());

describe('A pairing code (D75)', () => {
  test('Given a new code, when it is printed, then it is two groups of four characters of Crockford base32, read back to its characters', () => {
    const { code, characters } = secrets.newCode();

    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
    expect(code.replace('-', '')).toBe(characters);
    expect([...characters].every((character) => PAIRING_CODE_ALPHABET.includes(character))).toBe(
      true,
    );
    expect(secrets.readCode(code)).toBe(characters);
  });

  test.each([
    ['lower case', 'k7qm-3xwd', 'K7QM3XWD'],
    ['without its separator', 'K7QM3XWD', 'K7QM3XWD'],
    ['with spaces', ' K7QM 3XWD ', 'K7QM3XWD'],
    ['an O, an I and an L for digits', 'KOQM-IXLD', 'K0QM1X1D'],
  ])('Given a code typed %s, when it is read, then it is the code', (_, typed, characters) => {
    expect(secrets.readCode(typed)).toBe(characters);
  });

  test.each([
    ['too short', 'K7QM-3XW'],
    ['too long', 'K7QM-3XWDA'],
    ['a U, which no code has', 'K7QM-3XWU'],
    ['a symbol', 'K7QM-3XW!'],
  ])('Given a code %s, when it is read, then it is none', (_, typed) => {
    expect(secrets.readCode(typed)).toBeNull();
  });

  test('Given a secret, when it is hashed, then the hash is not the secret and is the same each time', () => {
    const token = secrets.newSecret();

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(secrets.newSecret()).not.toBe(token);
    expect(secrets.hashOf(token, TEST_TOKEN_KEY)).not.toContain(token);
    expect(secrets.hashOf(token, TEST_TOKEN_KEY)).toBe(secrets.hashOf(token, TEST_TOKEN_KEY));
    expect(secrets.hashOf(token, TEST_TOKEN_KEY)).toMatch(/^[0-9a-f]{64}$/);
  });
});
