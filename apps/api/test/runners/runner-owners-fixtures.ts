import { ErrorUtils } from '../../src/common/utils/error.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { RunnerPresenceService } from '../../src/runners/runner-presence.service';
import type { RunnerRepository } from '../../src/runners/runner.repository';
import type { MemberUser } from '../../src/members/members.interface';
import type { MembersService } from '../../src/members/members.service';
import { RunnerOwnersService } from '../../src/runners/runner-owners.service';
import type { PairedRunnerRef } from '../../src/runners/runners.interface';
import type { OwnerRef, TenantRef } from '../../src/tenancy/tenancy.interface';

// Whose Runner a member's work is, in the tests that build no database (D175): RunnerOwnersService
// and RunnerPresenceService over the people a test names, each member else a person of their own
// (`user-of-<tenant>/<member>`), and the Runner of a member's person.
//
// A member of a tenant and the person they are (D175): whose Runner runs their work.
export interface PersonOfMember {
  owner: OwnerRef;
  userId: string;
}

// The person of a member, in the tests that build no database: `user-of-<tenant>/<member>`, unless a
// test names its people — whose one membership it says.
const USER_OF = 'user-of-';
export const userOfMember = ({ tenantId, memberId }: OwnerRef): string =>
  `${USER_OF}${tenantId}/${memberId}`;

// The one membership of a person `user-of-<tenant>/<member>`; none for a person of another name.
const ownersOfName = (userId: string): OwnerRef[] =>
  [userId]
    .filter((name) => name.startsWith(USER_OF))
    .map((name) => name.slice(USER_OF.length).split('/'))
    .map(([tenantId = '', memberId = '']) => ({ tenantId, memberId }));

// The members a test knows, as the members' module answers them: the person of each, a person's
// memberships, and the persons of several members at once.
const membersOf = (people: readonly PersonOfMember[]) => ({
  userIdOf: (owner: OwnerRef): Promise<string | null> =>
    Promise.resolve(
      people.find((person) => person.owner.memberId === owner.memberId)?.userId ??
        userOfMember(owner),
    ),
  ownersOfUser: (userId: string): Promise<OwnerRef[]> => {
    const named = people.filter((person) => person.userId === userId);
    return Promise.resolve(
      named.length > 0 ? named.map((person) => person.owner) : ownersOfName(userId),
    );
  },
  userIdsOf: (tenant: TenantRef, memberIds: readonly string[]): Promise<MemberUser[]> =>
    Promise.resolve(
      memberIds.map((memberId) => ({
        memberId,
        userId:
          people.find((person) => person.owner.memberId === memberId)?.userId ??
          userOfMember({ tenantId: tenant.tenantId, memberId }),
      })),
    ),
});

// Whose a member's work's Runner is, over the people a test names: a member it does not name is the
// person `user-of-<tenant>/<member>`, with that one membership.
export const runnerOwnersOver = (people: readonly PersonOfMember[] = []): RunnerOwnersService =>
  new RunnerOwnersService(membersOf(people) as unknown as MembersService, new OptionalUtils());

// The people of these members, each a person of their own.
export const peopleOf = (owners: readonly OwnerRef[]): PersonOfMember[] =>
  owners.map((owner) => ({ owner, userId: userOfMember(owner) }));

// The Runner of a member's person, on a machine of the test's.
export const runnerOfMember = (owner: OwnerRef, name = 'MacBook'): PairedRunnerRef => ({
  runnerId: `runner-of-${owner.memberId}`,
  userId: userOfMember(owner),
  name,
});

// The presence of the people's Runners over a repository of the test's, whose `seen` only it writes.
export const presenceOver = (
  runners: RunnerRepository = { seen: () => Promise.resolve() } as unknown as RunnerRepository,
  owners: RunnerOwnersService = runnerOwnersOver(),
): RunnerPresenceService =>
  new RunnerPresenceService(runners, owners, new ErrorUtils(), new OptionalUtils());
