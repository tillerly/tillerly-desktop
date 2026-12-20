import type {
  OrganizationRole,
  MeView,
  MemberView,
} from '@tillerly/contracts/members/members.types';
import type { OwnerView } from '@tillerly/contracts/tenancy/tenancy.types';
import { shownTenant } from '@/lib/http/tenant';
import { tenantOf } from './tenants';

// What each role lets the member do with the organization's people (D50). The API refuses the
// rest; the pages hide it.

// Whether the tenant shown is the person's own: there they are nobody's admin and manage all.
const inTheirOwnTenant = (me: MeView): boolean => {
  const tenantId = shownTenant();
  return tenantId !== null && tenantOf(me, tenantId)?.kind === 'personal';
};

// What each role lets the person do with the organization's people and the tenant shown (D50): an
// organization admin, who manages the tenant, a team or a member, who may invite or deactivate,
// whose the work is, and a change of role applied at once or asked first when it demotes.
//
// An admin of the organization, while its tenant is shown (or outside every tenant).
export const isOrganizationAdmin = (me: MeView): boolean =>
  !inTheirOwnTenant(me) && me.member?.organization.role === 'admin';

// Whether the person manages the tenant shown — an actor's instances, the log's retention —: their
// own always, an organization as its admin (@OrganizationAdmin admitting the owner).
export const managesTenant = (me: MeView): boolean =>
  inTheirOwnTenant(me) || isOrganizationAdmin(me);

const adminTeamIdsOf = (me: MeView): ReadonlySet<string> =>
  new Set(me.member?.teams.filter((team) => team.role === 'admin').map((team) => team.id) ?? []);

// An organization admin manages every team's members; a team admin, their own team's.
export const managesTeam = (me: MeView, teamId: string): boolean =>
  isOrganizationAdmin(me) || adminTeamIdsOf(me).has(teamId);

export const mayInvite = (me: MeView): boolean =>
  isOrganizationAdmin(me) || adminTeamIdsOf(me).size > 0;

// Whether a member is the person asking: one of their members, one in each tenant of theirs — in
// their own tenant as in an organization (D69).
export const isViewer = (me: MeView, memberId: string): boolean =>
  me.tenants.some((tenant) => tenant.memberId === memberId);

// Whether the viewer may change a member at all: an organization admin, of a member still there —
// one deactivated is changed by nothing but an invitation (D74).
export const managesMember = (me: MeView, member: Pick<MemberView, 'deactivated'>): boolean =>
  isOrganizationAdmin(me) && !member.deactivated;

// Whether the viewer may deactivate a member (D74): as above, but never themselves — another admin
// does it.
export const mayDeactivate = (
  me: MeView,
  member: Pick<MemberView, 'id' | 'deactivated'>,
): boolean => managesMember(me, member) && !isViewer(me, member.id);

// Whether a piece of work is the viewer's: only its owner changes it, so a colleague's
// shows whose it is and offers nothing. Until who is asking is read, nothing is theirs: no action
// shows that the answer would take back.
export const isMine = (me: MeView | undefined, owner: OwnerView): boolean =>
  me !== undefined && isViewer(me, owner.id);

// A role of the organization or of a team: the same two words in both.
export type Role = OrganizationRole;

// How a change of role happens: a demotion asks first, as the person demoted — the viewer
// themselves, it may be — can no longer undo it (CONTEXT.md, Dashboard: an alert dialog guards
// every action hard to undo); a promotion happens at once.
export type RoleChange = 'confirm' | 'apply';

export const ROLE_CHANGE_FROM: Record<Role, RoleChange> = {
  admin: 'confirm',
  member: 'apply',
};

// Whom a demotion is told about: the viewer, who loses what they manage, or another member.
export type Demoted = 'self' | 'other';

export const demotedOf = (me: MeView, memberId: string): Demoted =>
  isViewer(me, memberId) ? 'self' : 'other';
