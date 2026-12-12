import type { MemberActivityView } from '@tillerly/contracts/member-activity/member-activity.types';
import type { MemberRunnerView } from '@tillerly/contracts/runners/runners.types';

// What the members of the tests are doing, typed by the contract. Imported by the tests only.

// What the members of the dashboard's tests are doing, typed by the contract: a member's activity,
// and Ada's, Bea's and Cleo's — a Runner connected, one seen yesterday, none paired.
//
// A member's activity: their Runner, or none paired, and their figures.
export const memberActivity = (
  memberId: string,
  runner: MemberRunnerView | null,
  enabledProjects = 0,
  activeBuilderTickets = 0,
  costLast7DaysUsd = 0,
): MemberActivityView => ({
  memberId,
  runner,
  enabledProjects,
  activeBuilderTickets,
  costLast7DaysUsd,
});

// Ada's Runner connected, Bea's seen yesterday, Cleo with none paired.
export const activityViews: MemberActivityView[] = [
  memberActivity('member-ada', { name: 'ada-mac', online: true, lastSeenAt: null }, 3, 2, 12.5),
  memberActivity(
    'member-bea',
    { name: 'bea-laptop', online: false, lastSeenAt: '2026-10-08T10:00:00.000Z' },
    2,
    1,
    3.5,
  ),
  memberActivity('member-cleo', null),
];
