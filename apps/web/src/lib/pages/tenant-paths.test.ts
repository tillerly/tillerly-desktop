import { afterEach, describe, expect, test } from 'vitest';
import { showTenant } from '@/lib/http/tenant';
import {
  crumbsInShownTenant,
  inShownTenant,
  inTenantRoute,
  pagePathOf,
  tenantPathOf,
  TENANT_ROUTE,
} from './tenant-paths';

// The pages of a tenant (D174): a page under its tenant; a link opened in the tenant shown, one
// already in a tenant, a relative one, and every link while no tenant is shown kept; a trail's
// crumbs leading into the tenant; a URL's page read without its tenant; a page's pattern matched
// under the tenant's route.
describe('the pages of a tenant', () => {
  afterEach(() => showTenant(null));

  test('Given a tenant and a page, when its path is made, then the page is under the tenant', () => {
    expect(tenantPathOf('tenant-acme', '/runs/run-1')).toBe('/t/tenant-acme/runs/run-1');
    expect(tenantPathOf('a/b', '/work')).toBe('/t/a%2Fb/work');
  });

  test('Given a tenant shown, when a link to a page is made, then it opens in that tenant', () => {
    showTenant('tenant-acme');

    expect(inShownTenant('/plans/plan-1')).toBe('/t/tenant-acme/plans/plan-1');
    expect(inShownTenant({ pathname: '/builder', search: '?status=open' })).toEqual({
      pathname: '/t/tenant-acme/builder',
      search: '?status=open',
      hash: undefined,
    });
  });

  test('Given a link already in a tenant, or relative, when it is made, then it is kept', () => {
    showTenant('tenant-acme');

    expect(inShownTenant('/t/tenant-other/work')).toBe('/t/tenant-other/work');
    expect(inShownTenant('?tab=log')).toBe('?tab=log');
    expect(inShownTenant({ search: '?x=1' })).toEqual({ search: '?x=1' });
  });

  test('Given a page’s trail, when it is shown in a tenant, then each crumb with a page leads there, and one with none stays text', () => {
    showTenant('tenant-acme');

    expect(
      crumbsInShownTenant([
        { label: 'Plans', to: '/plans' },
        { label: 'ACME-12', to: null },
      ]),
    ).toEqual([
      { label: 'Plans', to: '/t/tenant-acme/plans' },
      { label: 'ACME-12', to: null },
    ]);
  });

  test('Given no tenant shown, when a link is made, then it is kept', () => {
    showTenant(null);

    expect(inShownTenant('/work')).toBe('/work');
  });

  test('Given a URL of a tenant’s page, when the page is read from it, then the tenant is left out', () => {
    expect(pagePathOf('/t/tenant-acme/runs/run-1')).toBe('/runs/run-1');
    expect(pagePathOf('/t/tenant-acme')).toBe('/');
    expect(pagePathOf('/work')).toBe('/work');
  });

  test('Given a pattern of a page, when it is matched in a tenant, then it is under the tenant’s route', () => {
    expect(TENANT_ROUTE).toBe('/t/:tenantId');
    expect(inTenantRoute('/runs/:id')).toBe('/t/:tenantId/runs/:id');
  });
});
