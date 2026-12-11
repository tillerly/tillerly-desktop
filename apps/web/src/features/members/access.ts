import { NOT_SIGNED_IN } from '@tillerly/contracts/members/members.constants';
import type { QueryStatus } from '@tanstack/react-query';
import { ApiError } from '@/lib/http/client';
import type { MeView } from '@tillerly/contracts/members/members.types';

// What a person may reach of the dashboard (D51): nothing but their invitation's link when they are
// of no organization; the organization's people when they are in no team; everything from a team.
// In their own tenant, `personal`: the work, all of it, with no team asked, and none of an
// organization's people (tenants.ts).
export type Access = 'none' | 'organization' | 'team' | 'personal';

export const accessOf = ({ member }: MeView): Access => {
  if (member === null) {
    return 'none';
  }
  return member.teams.length > 0 ? 'team' : 'organization';
};

// A refusal that says the request is signed in as nobody (D115): no sign-in, or one that ended.
export const isSignedOut = (error: Error | null): boolean =>
  error instanceof ApiError && error.code === NOT_SIGNED_IN;

// Who is asking, once read: a super admin, who is never a member, and opens the control panel
// (D116), or a person who reaches what D51 says.
export type KnownAccess = Access | 'superAdmin';

export const knownAccessOf = (me: MeView): KnownAccess =>
  me.superAdmin ? 'superAdmin' : accessOf(me);

// Who is asking, while it is read: nothing is shown, so nothing is offered or redirected that the
// answer would take back. Signed in as nobody, the sign-in page (D115). Once it cannot be read, that
// is said, and nothing else: every page would otherwise show the viewer's own work as a colleague's,
// with nothing to do on it.
export type ViewerAccess = KnownAccess | 'pending' | 'signedOut' | 'failed';

const ACCESS_OF_STATUS: Record<
  QueryStatus,
  (me: MeView | undefined, error: Error | null) => ViewerAccess
> = {
  pending: () => 'pending',
  error: (_me, error) => (isSignedOut(error) ? 'signedOut' : 'failed'),
  success: (me) => (me === undefined ? 'team' : knownAccessOf(me)),
};

export const viewerAccessOf = ({
  status,
  data,
  error,
}: {
  status: QueryStatus;
  data: MeView | undefined;
  error: Error | null;
}): ViewerAccess => ACCESS_OF_STATUS[status](data, error);

// The organization of a member, by name; none for a person of no organization.
export const organizationNameOf = (me: MeView): string => me.member?.organization.name ?? '';
