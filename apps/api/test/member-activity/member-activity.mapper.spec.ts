import { describe, expect, test } from 'vitest';
import { MemberActivityMapper } from '../../src/member-activity/member-activity.mapper';
import type { MemberView } from '../../src/members/members.types';
import type { MemberRunnerView } from '../../src/runners/runners.types';

// What the members are doing (D147), put back on them by the mapper: one view per member, in their
// order, 0 and no Runner where a read found nothing for them.
const memberOf = (id: string): MemberView => ({
  id,
  name: id,
  email: `${id}@acme.example`,
  role: 'member',
  deactivated: false,
  teams: [],
});

const LAPTOP: MemberRunnerView = { name: 'laptop', online: true, lastSeenAt: null };

describe('MemberActivityMapper', () => {
  test('Given figures found for some members only, when the views are built, then each member has one, in their order, with 0 and no Runner where a read found nothing', () => {
    // given
    const mapper = new MemberActivityMapper();

    // when
    const views = mapper.toViews({
      members: [memberOf('ada'), memberOf('grace')],
      runners: new Map([['grace', LAPTOP]]),
      enabledProjects: [{ memberId: 'grace', value: 3 }],
      activeBuilderTickets: [{ memberId: 'ada', value: 2 }],
      costsLast7Days: [{ memberId: 'grace', value: 1.25 }],
    });

    // then
    expect(views).toEqual([
      {
        memberId: 'ada',
        runner: null,
        enabledProjects: 0,
        activeBuilderTickets: 2,
        costLast7DaysUsd: 0,
      },
      {
        memberId: 'grace',
        runner: LAPTOP,
        enabledProjects: 3,
        activeBuilderTickets: 0,
        costLast7DaysUsd: 1.25,
      },
    ]);
  });
});
