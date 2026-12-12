import { afterEach, describe, expect, test } from 'vitest';
import { showTenant } from '@/lib/http/tenant';
import { inTenant } from './tenant-key';

// `inTenant`, the key of a read in a tenant: the tenant shown is its first segment, so the same
// read keyed in two tenants has two keys.
describe('the key of a read in a tenant', () => {
  afterEach(() => showTenant(null));

  test('Given a tenant shown, when a key is made, then the tenant is its first segment', () => {
    showTenant('tenant-acme');

    expect(inTenant(['runs', 'detail', 'run-1'])).toEqual([
      'tenant-acme',
      'runs',
      'detail',
      'run-1',
    ]);
  });

  test('Given two tenants, when the same read is keyed in each, then the keys differ', () => {
    showTenant('tenant-acme');
    const inAcme = inTenant(['runs']);
    showTenant('tenant-personal');

    expect(inTenant(['runs'])).not.toEqual(inAcme);
  });
});
