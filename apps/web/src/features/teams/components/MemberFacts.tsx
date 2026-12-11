import type { MemberActivityView } from '@tillerly/contracts/member-activity/member-activity.types';
import { FactRows } from '@tillerly/ui/molecules/FactRows';
import { Async } from '@tillerly/ui/organisms/Async';
import { memberFactsOf } from '../member-facts';
import { activityOf } from '../member-rows';
import type { useMemberActivity } from '../queries';

// What one member is doing, once read: nothing for a member the read does not hold yet.
const Facts = ({ activity }: { activity: MemberActivityView | null }) => {
  if (activity === null) {
    return null;
  }
  return <FactRows facts={memberFactsOf(activity)} />;
};

interface MemberFactsProps {
  memberId: string;
  activity: ReturnType<typeof useMemberActivity>;
}

// What the member is doing (D147): read for every member at once, every 15 s; its refusal said
// here, the rest of the detail kept.
export const MemberFacts = ({ memberId, activity }: MemberFactsProps) => (
  <Async query={activity}>{(list) => <Facts activity={activityOf(list, memberId)} />}</Async>
);
