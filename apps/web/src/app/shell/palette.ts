import type { ParseKeys } from 'i18next';
import type { Access } from '@/features/members';
import type { Entitlement } from '@tillerly/contracts/entitlements/entitlements.types';
import { NEW_PLAN_PATH } from '@/lib/pages/paths/plans';
import { openSectionsOf } from '../settings/sections';
import { NAV_OF } from './nav';

// A place the palette jumps to (D138): the palette navigates only, among what the access
// reaches (D51), and the forms that start something, each with the screen that hosts it.
export interface PaletteEntry {
  to: string;
  label: ParseKeys<'shell'>;
}

export interface PaletteGroup {
  heading: ParseKeys<'shell'>;
  entries: readonly PaletteEntry[];
}

const entryOf = ({ to, label }: PaletteEntry): PaletteEntry => ({ to, label });

// What starts something: a new plan, for a member of a team (D51).
const STARTS_OF: Record<Access, readonly PaletteEntry[]> = {
  team: [{ to: NEW_PLAN_PATH, label: 'palette.newPlan' }],
  organization: [],
  none: [],
  personal: [{ to: NEW_PLAN_PATH, label: 'palette.newPlan' }],
};

// What starts something, the pages of the sidebar, then the sections of Settings that what the person
// holds opens (D185); a group with nothing is not offered.
export const paletteOf = (access: Access, held: readonly Entitlement[]): PaletteGroup[] =>
  [
    { heading: 'palette.start' as const, entries: STARTS_OF[access] },
    { heading: 'palette.pages' as const, entries: NAV_OF[access].map(entryOf) },
    { heading: 'palette.settings' as const, entries: openSectionsOf(access, held).map(entryOf) },
  ].filter(({ entries }) => entries.length > 0);

// The key that opens the palette with ⌘ on a Mac, Ctrl elsewhere.
const PALETTE_KEY = 'k';

export const isPaletteShortcut = (event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey'>) =>
  event.key.toLowerCase() === PALETTE_KEY && (event.metaKey || event.ctrlKey);
