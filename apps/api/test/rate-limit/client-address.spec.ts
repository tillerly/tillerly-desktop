import { describe, expect, test } from 'vitest';
import { FAILURE_KINDS } from '../../src/rate-limit/rate-limit.constants';
import { ClientAddressUtils } from '../../src/rate-limit/utils/client-address.utils';

// The keys failures are counted under (D97, D115): an address's and an email's for one kind of
// secret, each kind apart, an email never colliding with an address.
const clients = new ClientAddressUtils();

describe('ClientAddressUtils: the keys failures are counted under (D97, D115)', () => {
  test('Given an address and an email, when their keys are made for one kind, then each kind counts apart and an email never collides with an address', () => {
    expect(clients.failureKeyOfAddress('203.0.113.7', FAILURE_KINDS.password)).toBe(
      'password:203.0.113.7',
    );
    expect(clients.failureKeyOfAccount('ada@acme.com', FAILURE_KINDS.password)).toBe(
      'password:account:ada@acme.com',
    );
    expect(clients.failureKeyOfAddress('203.0.113.7', FAILURE_KINDS.runnerToken)).toBe(
      'runner-token:203.0.113.7',
    );
  });
});
