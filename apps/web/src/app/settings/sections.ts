import type { ParseKeys } from 'i18next';
import { opensEntry, type Access, type EntitledEntry } from '@/features/members';
import type { Entitlement } from '@tillerly/contracts/entitlements/entitlements.types';
import { ORGANIZATION_SETTINGS_PATH } from '@/lib/pages/paths/organization-settings';
import { TEAMS_PATH } from '@/lib/pages/paths/teams';
import { pagesIn, type PageDescriptor } from '@/lib/pages/page';
import { PAGES } from '../pages';

interface SettingsSection {
  to: string;
  label: ParseKeys<'shell'>;
}

const sectionsOf = ({ path, section }: PageDescriptor): SettingsSection[] =>
  section === undefined ? [] : [{ to: path, label: section }];

// The sections of Settings, in the order of PAGES: the order the first start fills them, the Runner
// before the harness, which is checked through it.
export const SETTINGS_SECTIONS: readonly SettingsSection[] = pagesIn(PAGES, 'settings').flatMap(
  sectionsOf,
);

// The words a section takes in a person's own tenant, where what an organization's admins set for
// everyone is the person's alone; a section not named keeps its own.
const PERSONAL_LABELS: Readonly<Record<string, ParseKeys<'shell'>>> = {
  [ORGANIZATION_SETTINGS_PATH]: 'settings.personal',
};

const inPersonalTenant = (section: SettingsSection): SettingsSection => ({
  to: section.to,
  label: PERSONAL_LABELS[section.to] ?? section.label,
});

// The sections each access reaches (D51): a member of no team, only the teams; in their own tenant,
// all but the teams, which only an organization has, under their own words.
export const SETTINGS_SECTIONS_OF: Record<Access, readonly SettingsSection[]> = {
  team: SETTINGS_SECTIONS,
  organization: SETTINGS_SECTIONS.filter((section) => section.to === TEAMS_PATH),
  none: [],
  personal: SETTINGS_SECTIONS.filter((section) => section.to !== TEAMS_PATH).map(inPersonalTenant),
};

// Settings opens on the first section the access reaches; a person of no organization reaches none.
export const firstSectionOf = (access: Access): string =>
  SETTINGS_SECTIONS_OF[access][0]?.to ?? TEAMS_PATH;

// The sections that are entries of the phase 2 (D185), by access: the teams — the organization's
// members and invitations with them —, and the organization's settings except in a person's own
// tenant, whose settings are theirs.
const ORGANIZATION_ENTRIES: Readonly<Partial<Record<string, EntitledEntry>>> = {
  [TEAMS_PATH]: 'teams',
  [ORGANIZATION_SETTINGS_PATH]: 'organizationSettings',
};
const SECTION_ENTRIES_OF: Record<Access, Readonly<Partial<Record<string, EntitledEntry>>>> = {
  team: ORGANIZATION_ENTRIES,
  organization: ORGANIZATION_ENTRIES,
  none: ORGANIZATION_ENTRIES,
  personal: { [TEAMS_PATH]: 'teams' },
};

// The sections the access reaches that what the person holds opens: an entry of the phase 2 only
// with `online`.
export const openSectionsOf = (
  access: Access,
  held: readonly Entitlement[],
): readonly SettingsSection[] =>
  SETTINGS_SECTIONS_OF[access].filter((section) =>
    [SECTION_ENTRIES_OF[access][section.to]]
      .filter((entry): entry is EntitledEntry => entry !== undefined)
      .every((entry) => opensEntry(held, entry)),
  );

// The two groups of the sections in the sidebar (D138): the member's own settings, then the
// organization's, which its admins set for everyone.
export type SettingsGroup = 'you' | 'organization';

const GROUPS: readonly SettingsGroup[] = ['you', 'organization'];

const ORGANIZATION_SECTIONS: readonly string[] = [TEAMS_PATH, ORGANIZATION_SETTINGS_PATH];

// The sections set for everyone, by access: in their own tenant, everything is the person's.
const ORGANIZATION_SECTIONS_OF: Record<Access, readonly string[]> = {
  team: ORGANIZATION_SECTIONS,
  organization: ORGANIZATION_SECTIONS,
  none: ORGANIZATION_SECTIONS,
  personal: [],
};

const groupOf = (access: Access, section: SettingsSection): SettingsGroup =>
  ORGANIZATION_SECTIONS_OF[access].includes(section.to) ? 'organization' : 'you';

export interface SettingsSectionGroup {
  group: SettingsGroup;
  sections: readonly SettingsSection[];
}

// The groups the access reaches, each with its sections in their order — those what the person holds
// opens (D185); a group with none is not offered (a member of no team has only the organization's
// teams, D51).
export const settingsGroupsOf = (
  access: Access,
  held: readonly Entitlement[],
): SettingsSectionGroup[] =>
  GROUPS.map((group) => ({
    group,
    sections: openSectionsOf(access, held).filter((section) => groupOf(access, section) === group),
  })).filter(({ sections }) => sections.length > 0);
