import { describe, expect, test } from 'vitest';
import { invalidatedBy } from '@/test/invalidation';
import { useRevokeInvitation } from './queries';

// What an invitation revoked makes the dashboard read again, through `invalidatedBy`: the people
// effect (D197) — the invitations under the people's prefix, and who is asking.
describe('the writes of the invitations', () => {
  test('Given an invitation revoked, when the API took it, then the people and who is asking are read again, and nothing else', async () => {
    expect(await invalidatedBy(useRevokeInvitation, 'invitation-1')).toEqual(['people', 'me']);
  });
});
