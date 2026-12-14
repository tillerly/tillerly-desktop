import { describe, expect, test } from 'vitest';
import { invalidatedBy } from '@/test/invalidation';
import {
  useCreateTeam,
  useDeactivateMember,
  useRemoveTeamMember,
  useRenameTeam,
  useSetTeamMember,
} from './queries';

// What each write of the teams makes the dashboard read again, through `invalidatedBy`: the
// people effect (D197) — the members, the teams and the invitations, one prefix, and who is asking,
// whose role and teams may have changed —, and nothing of the work.
describe('the writes of the teams', () => {
  test.each([
    ['a team made', () => invalidatedBy(useCreateTeam, { name: 'Payments' })],
    [
      'a team renamed',
      () => invalidatedBy(useRenameTeam, { id: 'team-1', body: { name: 'Checkout' } }),
    ],
    [
      'a member put in a team',
      () =>
        invalidatedBy(useSetTeamMember, {
          teamId: 'team-1',
          memberId: 'member-1',
          body: { role: 'member' },
        }),
    ],
    [
      'a member taken out of a team',
      () => invalidatedBy(useRemoveTeamMember, { teamId: 'team-1', memberId: 'member-1' }),
    ],
    ['a member deactivated', () => invalidatedBy(useDeactivateMember, 'member-1')],
  ])(
    'Given %s, when the API took it, then the people and who is asking are read again, and nothing else',
    async (_write, run) => {
      expect(await run()).toEqual(['people', 'me']);
    },
  );
});
