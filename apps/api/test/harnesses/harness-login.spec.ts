import { describe, expect, test } from 'vitest';
import { HarnessLoginUtils } from '../../src/harnesses/utils/harness-login.utils';

// `HarnessLoginUtils.checkedWith`, the login a person's Runner checks a harness with (D179): the
// API key only when every member of the person set it, the account otherwise — by default, and
// with no member.
const logins = new HarnessLoginUtils();

describe("HarnessLoginUtils: the login a person's Runner checks a harness with (D179)", () => {
  test.each([
    ['every member on an API key', ['api_key', 'api_key'], 2, 'api_key'],
    ['one member on the account', ['api_key', 'account'], 2, 'account'],
    ['a member who set nothing, the account by default', ['api_key'], 2, 'account'],
    ['no member who set anything', [], 1, 'account'],
    ['no member at all', [], 0, 'account'],
  ] as const)(
    'Given %s, when the check is asked, then it reads the %s',
    (_case, set, members, login) => {
      expect(logins.checkedWith({ logins: set, members })).toBe(login);
    },
  );
});
