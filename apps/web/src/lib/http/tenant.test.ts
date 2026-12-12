import { afterEach, describe, expect, test } from 'vitest';
import { isOfThePerson, pathInTenant, requestPathOf, showTenant } from './tenant';

// The path a request is sent at (D174): in a tenant, a route of the work under its mount at its own
// path, its query kept, the tenant's id encoded; a route of the person's own as it is, and a path
// that only starts like one is not one; with no tenant shown, a path as it is.
const ACME = 'tenant-acme';

describe('the tenant a request acts in', () => {
  afterEach(() => showTenant(null));

  test('Given a route of the work, when it is sent in a tenant, then it goes through that tenant’s mount', () => {
    expect(pathInTenant('/runs/run-1', ACME)).toBe(`/tenants/${ACME}/runs/run-1`);
    expect(pathInTenant('/runs?before=x', ACME)).toBe(`/tenants/${ACME}/runs?before=x`);
  });

  test('Given any route of the work, when it is sent in a tenant, then it keeps its own path under the mount, renamed by nothing', () => {
    expect(pathInTenant('/workspace', ACME)).toBe(`/tenants/${ACME}/workspace`);
    expect(pathInTenant('/settings', ACME)).toBe(`/tenants/${ACME}/settings`);
    expect(pathInTenant('/settings?x=1', ACME)).toBe(`/tenants/${ACME}/settings?x=1`);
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
    showTenant(null);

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
