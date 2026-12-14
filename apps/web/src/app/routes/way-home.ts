import type { ParseKeys } from 'i18next';
import type { Access } from '@/features/members';
import { ROOT_PATH } from '@/lib/pages/paths/frame';
import { HOME_OF } from '../shell/nav';

type WayHomeKey = Extract<ParseKeys<'shell'>, `notFound.to${string}`>;

// Page not found's one action: the home of whoever asks, and its words.
export interface WayHome {
  to: string;
  label: WayHomeKey;
}

// A member's home is the one the root opens on (D51): Work from a team, the teams from none. One of no
// organization reaches no page of the frame, and is never told a page is not there.
const TO_WORK: WayHomeKey = 'notFound.toWork';

const MEMBERS_HOME: Record<Access, WayHomeKey> = {
  team: TO_WORK,
  organization: 'notFound.toTeams',
  none: TO_WORK,
  // Their own tenant's home is Work.
  personal: TO_WORK,
};

export const membersHomeOf = (access: Access): WayHome => ({
  to: HOME_OF[access],
  label: MEMBERS_HOME[access],
});

// Outside the frame, no one is known yet: the root sends each to their home.
export const OUTSIDE_HOME: WayHome = { to: ROOT_PATH, label: 'notFound.toDashboard' };
