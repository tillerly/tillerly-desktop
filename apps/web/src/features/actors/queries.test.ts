import { describe, expect, test } from 'vitest';
import { invalidatedBy } from '@/test/invalidation';
import { useUpdateActor, useUpdateResolverSlots } from './queries';

describe('the writes of the agents', () => {
  test("Given the organization's limit or a member's resolvers saved, when the API took it, then the agents, the sessions, the tickets and the alerts are read again", async () => {
    const changed = ['actors', 'runs', 'delivery', 'overview'];

    expect(
      await invalidatedBy(useUpdateActor, { id: 'actor-resolver', body: { instances: 2 } }),
    ).toEqual(changed);
    expect(
      await invalidatedBy(useUpdateResolverSlots, { id: 'actor-resolver', body: { slots: 2 } }),
    ).toEqual(changed);
  });
});
