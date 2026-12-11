import type {
  OutcomeScopeKind,
  OutcomeSubjectView,
} from '@tillerly/contracts/outcomes/outcomes.types';
import { isOrganizationAdmin } from '@/features/members';
import type { OutcomesSearch } from './search';
import type { MeView } from '@tillerly/contracts/members/members.types';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';

// Whose figures the scope menu offers (the brief): the viewer's own; the organization and every
// team to an organization admin; to a team's admin, the teams they administer. A member is opened from
// a breakdown's row, and then named in the menu as the scope shown.

export interface ScopeOption {
  // The menu's value: the scope and its id.
  value: string;
  scope: OutcomeScopeKind;
  id: string | null;
  // The words of the option: the viewer's own are "Me", the organization's are its name.
  name: string | null;
}

const SEPARATOR = ':';

export const scopeValueOf = (scope: OutcomeScopeKind, id: string | null): string =>
  `${scope}${SEPARATOR}${id ?? ''}`;

const optionOf = (
  scope: OutcomeScopeKind,
  id: string | null,
  name: string | null,
): ScopeOption => ({
  value: scopeValueOf(scope, id),
  scope,
  id,
  name,
});

// The teams the viewer reads: every one for an organization admin — none until the teams are read —,
// else those they administer.
const teamsOf = (me: MeView, teams: readonly TeamView[] | undefined): ScopeOption[] => {
  if (isOrganizationAdmin(me)) {
    return (teams ?? []).map((team) => optionOf('team', team.id, team.name));
  }
  return (me.member?.teams ?? [])
    .filter((team) => team.role === 'admin')
    .map((team) => optionOf('team', team.id, team.name));
};

const organizationOf = (me: MeView): ScopeOption[] =>
  isOrganizationAdmin(me)
    ? [optionOf('organization', null, me.member?.organization.name ?? null)]
    : [];

// The scope shown when the menu has no option for it: a member opened from a breakdown.
const shownOf = (
  options: readonly ScopeOption[],
  search: OutcomesSearch,
  subject: OutcomeSubjectView | null,
): ScopeOption[] => {
  const value = scopeValueOf(search.scope, search.id);
  if (options.some((option) => option.value === value)) {
    return [];
  }
  return [optionOf(search.scope, search.id, subject?.name ?? null)];
};

// Until the viewer is read, only their own figures.
export const scopeOptionsOf = (
  me: MeView | undefined,
  teams: readonly TeamView[] | undefined,
  search: OutcomesSearch,
  subject: OutcomeSubjectView | null,
): ScopeOption[] => {
  const viewer = [optionOf('member', null, null)];
  const offered = me === undefined ? viewer : viewer.concat(organizationOf(me), teamsOf(me, teams));
  return offered.concat(shownOf(offered, search, subject));
};
