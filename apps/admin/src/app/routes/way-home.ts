import type { ParseKeys } from 'i18next';
import { PLATFORM_PATH } from '@/features/platform';

type WayHomeKey = Extract<ParseKeys<'shell'>, `notFound.to${string}`>;

// Page not found's one action: the way home, and its words.
export interface WayHome {
  to: string;
  label: WayHomeKey;
}

// The panel's home, a super admin's (D116): the organizations.
export const PANEL_HOME: WayHome = { to: PLATFORM_PATH, label: 'notFound.toOrganizations' };
