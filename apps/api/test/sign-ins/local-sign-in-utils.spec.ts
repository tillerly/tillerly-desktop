import { describe, expect, test } from 'vitest';
import { SecretTokenUtils } from '../../src/common/utils/secret-token.utils';
import { LocalPersonUtils } from '../../src/sign-ins/local/utils/local-person.utils';
import { LocalSecretUtils } from '../../src/sign-ins/local/utils/local-secret.utils';
import { TEST_TOKEN_KEY } from '../common/test-config';

// The sign-in with no password on a person's machine (D185), its two utils: the machine's local
// secret admitted, another, its prefix, an empty one and one longer refused LOCAL_SECRET_REFUSED,
// never repeating either; the system's user as a person — named by their username, their email
// <username>@localhost, their subject local:<username> —, what an email cannot hold made a - in it.
const SECRET = 'the local secret of this machine';

describe('LocalSecretUtils', () => {
  const secrets = new LocalSecretUtils(new SecretTokenUtils());

  test("Given the machine's local secret, then it is admitted", () => {
    expect(secrets.refusalOf(SECRET, SECRET, TEST_TOKEN_KEY)).toBeNull();
  });

  test.each([
    ['another secret', 'another secret of another machine'],
    ['its prefix', SECRET.slice(0, 10)],
    ['an empty one', ''],
    ['one longer', `${SECRET}!`],
  ])('Given %s, then it is refused LOCAL_SECRET_REFUSED, never repeating either', (_case, sent) => {
    const refusal = secrets.refusalOf(sent, SECRET, TEST_TOKEN_KEY);

    expect(refusal?.code).toBe('LOCAL_SECRET_REFUSED');
    expect(refusal?.message).not.toContain(SECRET);
  });
});

describe('LocalPersonUtils', () => {
  const people = new LocalPersonUtils();

  test('Given a username, then the person is named by it, their email <username>@localhost, their subject local:<username>', () => {
    expect(people.personOf('ada')).toEqual({
      name: 'ada',
      email: 'ada@localhost',
      subject: 'local:ada',
    });
  });

  test('Given a username holding what an email cannot — an @, a space, capitals —, then each run of it is a - in the email only, lowercased', () => {
    expect(people.personOf('Ada Lovelace@acme.example')).toEqual({
      name: 'Ada Lovelace@acme.example',
      email: 'ada-lovelace-acme.example@localhost',
      subject: 'local:Ada Lovelace@acme.example',
    });
  });
});
