import { describe, expect, test } from 'vitest';
import { TenantLoopUtils } from '../../src/tenancy/utils/tenant-loop.utils';

// A background loop's work, once per organization that has some (`TenantLoopUtils.each`): each runs
// once, in order, and one that fails is reported while the next still runs.
describe("TenantLoopUtils.each: a loop's work, once per organization that has some", () => {
  test('Given three organizations and the second failing, when a loop runs, then each runs once, in order, and only the second is reported', async () => {
    // given
    const ran: string[] = [];
    const failed: string[] = [];

    // when
    await new TenantLoopUtils().each(
      [{ tenantId: 'a' }, { tenantId: 'b' }, { tenantId: 'c' }],
      async ({ tenantId }) => {
        ran.push(tenantId);
        await (tenantId === 'b' ? Promise.reject(new Error('boom')) : Promise.resolve());
      },
      (error, { tenantId }) => failed.push(`${tenantId}: ${(error as Error).message}`),
    );

    // then
    expect(ran).toEqual(['a', 'b', 'c']);
    expect(failed).toEqual(['b: boom']);
  });
});
