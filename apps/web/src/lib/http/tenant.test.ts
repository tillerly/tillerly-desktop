import { afterEach, describe, expect, test } from 'vitest';
import { isOfThePerson, pathInTenant, requestPathOf, showTenant } from './tenant';

const ACME = 'tenant-acme';

describe('the tenant a request acts in', () => {
  afterEach(() => showTenant(null));

  test('Given a route of the work, when it is sent in a tenant, then it goes through that tenant’s mount', () => {
    expect(pathInTenant('/runs/run-1', ACME)).toBe(`/tenants/${ACME}/runs/run-1`);
    expect(pathInTenant('/runs?before=x', ACME)).toBe(`/tenants/${ACME}/runs?before=x`);
  });

  test('Given a route named apart in a tenant, when it is sent in a tenant, then it is its twin’s path', () => {
    expect(pathInTenant('/settings', ACME)).toBe(`/tenants/${ACME}/workspace`);
    expect(pathInTenant('/organization/settings', ACME)).toBe(`/tenants/${ACME}/settings`);
  });

  test('Given a route of the person, when it is sent in a tenant, then it is sent as it is', () => {
    ['/me', '/me/password', '/runners/mine', '/runners/pairings/AB-12', '/sign-in']
      .concat(['/invitations/accept', '/password-links/use', '/registrations/verify'])
      .concat(['/password-resets/use'])
      .forEach((path) => expect(pathInTenant(path, ACME)).toBe(path));
  });

  test('Given a path that only starts like a route of the person, when it is read, then it is not one', () => {
    expect(isOfThePerson('/members')).toBe(false);
    expect(isOfThePerson('/invitations')).toBe(false);
    expect(isOfThePerson('/invitations/inv-1/link')).toBe(false);
    expect(isOfThePerson('/me')).toBe(true);
  });

  test('Given no tenant shown, when a request is sent, then it is sent as it is', () => {
    expect(requestPathOf('/runs')).toBe('/runs');
  });

  test('Given a tenant shown, when a request is sent, then it acts in that tenant', () => {
    showTenant(ACME);

    expect(requestPathOf('/runs')).toBe(`/tenants/${ACME}/runs`);
  });

  test('Given a tenant id with a character a URL reserves, when it is sent, then it is encoded', () => {
    expect(pathInTenant('/runs', 'a/b')).toBe('/tenants/a%2Fb/runs');
  });
});
