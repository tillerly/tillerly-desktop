import { describe, expect, test } from 'vitest';
import { TenantMapper } from '../../src/tenants/tenant.mapper';

// A tenant's row and what the code reads of it (D174): its reference, when it was made.
describe('TenantMapper', () => {
  const mapper = new TenantMapper();

  test('Given a tenant row, when it is read as a reference, then it names the tenant by its id', () => {
    expect(mapper.toRef({ id: 'tenant-1' })).toEqual({ tenantId: 'tenant-1' });
  });

  test('Given when a tenant was made, when it is read, then it crosses as an ISO string (Outcomes)', () => {
    expect(mapper.toCreatedAt({ createdAt: new Date('2026-11-28T09:30:00.000Z') })).toBe(
      '2026-11-28T09:30:00.000Z',
    );
  });

  test("Given an organization's tenant and a person's own, when a Runner is told whose work it is, then the organization's name, and \"Personal\" for a person's own (D175)", () => {
    expect(mapper.toWorkTenant({ id: 'tenant-acme', organization: { name: 'Acme' } })).toEqual({
      id: 'tenant-acme',
      name: 'Acme',
    });
    expect(mapper.toWorkTenant({ id: 'tenant-ada', organization: null })).toEqual({
      id: 'tenant-ada',
      name: 'Personal',
    });
  });
});
