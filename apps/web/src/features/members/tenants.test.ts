import { afterEach, describe, expect, test } from 'vitest';
import { meView, superAdminView } from '@/mocks/fixtures/members';
import { showTenant } from '@/lib/http/tenant';
import { isOrganizationAdmin, managesTenant } from './roles';
import { accessIn, defaultTenantOf, tenantKindOf, tenantOf } from './tenants';

// The tenants of a person (D174): which opens when none is named — their organization, else their
// own, none for a super admin —, whether an id is theirs, what they reach in each (their own work
// in their own tenant, D51's by their teams in an organization's) and whether they manage it.
const ACME_ADMIN = meView({ role: 'admin', teams: [] });
const ALONE = meView({ member: false });

describe('The tenants of a person (D174)', () => {
  afterEach(() => showTenant(null));

  test('Given a person with an organization, when no tenant is named, then the organization opens', () => {
    expect(defaultTenantOf(ACME_ADMIN)?.id).toBe('org-acme');
  });

  test('Given a person alone, when no tenant is named, then their own opens', () => {
    expect(defaultTenantOf(ALONE)?.id).toBe('tenant-ada');
  });

  test('Given a super admin, who has no tenant, when one is asked for, then there is none', () => {
    expect(defaultTenantOf(superAdminView)).toBeNull();
  });

  test('Given a tenant id, when it is not one of the person’s, then it is not theirs', () => {
    expect(tenantOf(ACME_ADMIN, 'org-other')).toBeNull();
    expect(tenantOf(ACME_ADMIN, 'tenant-ada')?.kind).toBe('personal');
  });

  test("Given the tenant the URL names, when its kind is read, then it is the tenant's — an organization's outside every tenant, before who is asking is read, or for one not theirs", () => {
    expect(tenantKindOf(ACME_ADMIN, 'tenant-ada')).toBe('personal');
    expect(tenantKindOf(ACME_ADMIN, 'org-acme')).toBe('organization');
    expect(tenantKindOf(ACME_ADMIN, undefined)).toBe('organization');
    expect(tenantKindOf(undefined, 'tenant-ada')).toBe('organization');
    expect(tenantKindOf(ACME_ADMIN, 'org-other')).toBe('organization');
  });

  test('Given their own tenant, when what they reach is read, then it is their own work, whatever their organization says', () => {
    const own = tenantOf(ACME_ADMIN, 'tenant-ada');

    expect(own === null ? null : accessIn(ACME_ADMIN, own)).toBe('personal');
  });

  test('Given an organization’s tenant, when what they reach is read, then it is D51’s by their teams', () => {
    const acme = tenantOf(ACME_ADMIN, 'org-acme');

    expect(acme === null ? null : accessIn(ACME_ADMIN, acme)).toBe('organization');
  });

  test('Given their own tenant shown, when what they manage is read, then they manage it and are no organization admin there', () => {
    showTenant('tenant-ada');

    expect(managesTenant(ACME_ADMIN)).toBe(true);
    expect(isOrganizationAdmin(ACME_ADMIN)).toBe(false);
  });

  test('Given the organization shown, when what they manage is read, then an admin manages it and a member does not', () => {
    showTenant('org-acme');

    expect(managesTenant(ACME_ADMIN)).toBe(true);
    expect(managesTenant(meView({ role: 'member' }))).toBe(false);
  });
});
