import { useOpenHumanActions } from '@/features/delivery';
import type { NavBadge } from '@/lib/pages/page';

// How many open human actions wait for the member, once they are read.
const useOpenHumanActionsCount = (): number => useOpenHumanActions().data?.length ?? 0;

// The count each kind of badge shows, read by a hook of the feature that owns it.
export const NAV_BADGE_COUNT: Record<NavBadge, () => number> = {
  openHumanActions: useOpenHumanActionsCount,
};
