import { describe, expect, test } from 'vitest';
import { invalidatedBy } from '@/test/invalidation';
import { useSetMemberRole } from './queries';

// What a member's role changed makes the dashboard read again, through `invalidatedBy`: the people
// effect (D197) — the members, and who is asking, whose role it may be.
describe('the writes of the members', () => {
  test("Given a member's role changed, when the API took it, then the people and who is asking are read again, and nothing else", async () => {
    expect(
      await invalidatedBy(useSetMemberRole, { id: 'member-1', body: { role: 'admin' } }),
    ).toEqual(['people', 'me']);
  });
});
