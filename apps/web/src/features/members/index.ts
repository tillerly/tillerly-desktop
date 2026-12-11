// The barrel of the members feature: what app/ and the other people features may import. Who is
// asking and what they reach (D51), the roles (D50), a member's role and teams, and the gates. The
// members' tab is the teams feature's (Settings › Teams), which links their work.
export { membersKeys, peopleWrites } from './keys';
export { heldBy, opensEntry, type EntitledEntry } from './entitlements';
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
  organizationNameOf,
  viewerAccessOf,
  isSignedOut,
  type Access,
  type KnownAccess,
  type ViewerAccess,
} from './access';
export {
  demotedOf,
  isOrganizationAdmin,
  isViewer,
  managesMember,
  managesTeam,
  mayDeactivate,
  mayInvite,
  ROLE_CHANGE_FROM,
  type Demoted,
  type Role,
} from './roles';
export { ORGANIZATION_ROLE, TEAM_ROLE } from './labels';
export { teamsLineOf } from './team-line';
export { MeNotReadPage, NoOrganizationPage, NoTeamNotice } from './components/AccessGate';
