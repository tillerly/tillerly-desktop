import type { GroupKey } from '@/lib/i18n/keys';
import type { Column } from '@tillerly/ui/organisms/columns';

// The columns of the control panel's tables, each in order: the organizations, an organization's
// people and teams, and the built-in prompt blocks.
//
// The columns of the organizations, in order; OrganizationRow renders its cells in the same. The
// counts are numeric columns.
export const ORGANIZATION_COLUMNS: readonly Column<
  GroupKey<'platform', 'organizations.columns'>
>[] = [
  { label: 'organizations.columns.name' },
  { label: 'organizations.columns.admins', numeric: true },
  { label: 'organizations.columns.members', numeric: true },
  { label: 'organizations.columns.teams', numeric: true },
  { label: 'organizations.columns.openInvitations', numeric: true },
  { label: 'organizations.columns.createdAt' },
];

// The columns of an organization's people; PersonRow renders its cells in the same, its menu last.
export const PERSON_COLUMNS: readonly Column<GroupKey<'platform', 'registry.people.columns'>>[] = [
  { label: 'registry.people.columns.name' },
  { label: 'registry.people.columns.email' },
  { label: 'registry.people.columns.role' },
  { label: 'registry.people.columns.actions', className: 'w-12', srOnly: true },
];

// The columns of the built-in blocks; PromptBlockRow renders its cells in the same, its moves and
// its menu last.
export const PROMPT_BLOCK_COLUMNS: readonly Column<GroupKey<'platform', 'promptBlocks.columns'>>[] =
  [
    { label: 'promptBlocks.columns.name' },
    { label: 'promptBlocks.columns.id' },
    { label: 'promptBlocks.columns.actors' },
    { label: 'promptBlocks.columns.description' },
    { label: 'promptBlocks.columns.actions', className: 'w-32', srOnly: true },
  ];

// The columns of an organization's teams; TeamRow renders its cells in the same.
export const TEAM_COLUMNS: readonly Column<GroupKey<'platform', 'registry.teams.columns'>>[] = [
  { label: 'registry.teams.columns.name' },
  { label: 'registry.teams.columns.members', numeric: true },
];
