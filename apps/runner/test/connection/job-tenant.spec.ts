import { describe, expect, test } from 'vitest';
import { JobTenantUtils } from '../../src/connection/utils/job-tenant.utils';
// Whose work a job is, in the Runner's log (D175): its tenant's name after its run, and none said
// by an API that names no tenant.

const ACME = { id: 'tenant-acme', name: 'Acme' };

describe("A job's tenant in the Runner's log (D175)", () => {
  test("Given a job naming its tenant, when the Runner logs it, then the tenant's name follows its run; a job of an API that names no tenant names none", () => {
    const tenants = new JobTenantUtils();

    expect(tenants.ofJob(ACME)).toBe(' (Acme)');
    expect(tenants.ofJob(null)).toBe('');
  });
});
