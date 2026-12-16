import type { ParseKeys } from 'i18next';
import type { Demoted } from '@/features/members';
import { PRESENCE_GLYPH } from '@/features/my-runner';
import type { GroupKey } from '@/lib/i18n/keys';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';
import type { MemberRoleWord, MemberRunnerState } from './member-rows';

// The words of Settings › Teams a rule chooses, as keys of the teams bundle — a demotion's
// question, the role a row says, a member's Runner with its glyph — and the grid of the members'
// rows.
export type TeamsKey = ParseKeys<'teams'>;

// What a demotion from team admin asks first, by whom it demotes.
export const TEAM_DEMOTION: Record<Demoted, GroupKey<'teams', 'team'>> = {
  self: 'team.demoteSelf',
  other: 'team.demoteOther',
};

// What a demotion from organization admin asks first, by whom it demotes.
export const ORGANIZATION_DEMOTION: Record<Demoted, GroupKey<'teams', 'members'>> = {
  self: 'members.demoteSelf',
  other: 'members.demoteOther',
};

export const MEMBER_ROLE_WORD: Record<MemberRoleWord, GroupKey<'teams', 'roleWord'>> = {
  organizationAdmin: 'roleWord.organizationAdmin',
  teamAdmin: 'roleWord.teamAdmin',
  member: 'roleWord.member',
};

// A member's Runner on their row: connected as Settings › This machine draws it, a colleague's Runner not
// connected a hollow ring — not a problem of the viewer's —, none paired nothing set.
export const MEMBER_RUNNER: Record<
  MemberRunnerState,
  { glyph: GlyphState; label: GroupKey<'teams', 'runner'> }
> = {
  online: { glyph: PRESENCE_GLYPH.online, label: 'runner.online' },
  offline: { glyph: 'waiting', label: 'runner.offline' },
  notPaired: { glyph: 'unset', label: 'runner.notPaired' },
};

// The grid of the members' rows and of their heads (design/dashboard/03-COMPONENTS.md, DataRows):
// the member, their teams, their role and their Runner side by side once the pane is wide
// enough; below it, under the member.
const COLUMNS = '@2xl:grid-cols-[minmax(0,1.5fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_7rem]';

export const MEMBER_ROW_GRID = `relative flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-row-border px-2 py-2 hover:bg-muted @2xl:grid ${COLUMNS} @2xl:gap-x-4`;

export const MEMBER_HEADS_GRID = `hidden px-2 pb-2 text-xs text-text-3 @2xl:grid ${COLUMNS} @2xl:gap-x-4`;

// The member's link covers the whole row.
export const MEMBER_NAME_CELL =
  'flex min-w-0 basis-full items-center gap-2.5 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring @2xl:basis-auto';

// A cell after the member: under them on a narrow pane, its name before it for a screen reader.
export const MEMBER_CELL = 'flex min-w-0 items-center gap-1.5 pl-9.5 text-sm @2xl:pl-0';
