// The barrel of the members feature: what app/ and the other people features may import. Who is
// asking and what they reach (D51), the roles (D50), a member's role and teams, and the gates. The
// members' tab is the teams feature's (Settings › Teams), which links their work.
export { membersKeys, peopleKeys, peopleWrites } from './keys';
export { ENTRY_NEEDS, heldBy, opensEntry, type EntitledEntry } from './entitlements';
export {
  useIsMine,
  useOpens,
  useIsOrganizationAdmin,
  useManagesTenant,
  useMe,
  useMembers,
  useSetMemberRole,
} from './queries';
export { accessIn, defaultTenantOf, tenantOf } from './tenants';
export {
  accessOf,
  knownAccessOf,
  organizationNameOf,
  viewerAccessOf,
  isSignedOut,
  type Access,
  type KnownAccess,
  type ViewerAccess,
} from './access';
export {
  demotedOf,
  isMine,
  isOrganizationAdmin,
  isViewer,
  managesMember,
  managesTeam,
  managesTenant,
  mayDeactivate,
  mayInvite,
  ROLE_CHANGE_FROM,
  type Demoted,
  type Role,
} from './roles';
export { ORGANIZATION_ROLE, TEAM_ROLE } from './labels';
export { teamsLineOf } from './team-line';
export { MeNotReadPage, NoOrganizationPage, NoTeamNotice } from './components/AccessGate';
export { ColleagueName } from './components/ColleagueName';
