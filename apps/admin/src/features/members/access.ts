import type { MeView } from '@tillerly/contracts/members/members.types';
import { NOT_SIGNED_IN } from '@tillerly/contracts/members/members.constants';
import type { QueryStatus } from '@tanstack/react-query';
import { ApiError } from '@/lib/http/client';

// Who is asking, as the control panel sees them (D116): a super admin opens it; anyone else signed in
// at this origin is a member, whose place is the dashboard; while it is read nothing is shown; signed
// in as nobody, the panel's sign-in page; when it cannot be read, that alone.
export type PanelAccess = 'superAdmin' | 'member' | 'pending' | 'signedOut' | 'failed';

// A refusal that says the request is signed in as nobody (D115): no sign-in, or one that ended.
export const isSignedOut = (error: Error | null): boolean =>
  error instanceof ApiError && error.code === NOT_SIGNED_IN;

const knownAccessOf = (me: MeView): PanelAccess => (me.superAdmin ? 'superAdmin' : 'member');

const ACCESS_OF_STATUS: Record<
  QueryStatus,
  (me: MeView | undefined, error: Error | null) => PanelAccess
> = {
  pending: () => 'pending',
  error: (_me, error) => (isSignedOut(error) ? 'signedOut' : 'failed'),
  success: (me) => (me === undefined ? 'pending' : knownAccessOf(me)),
};

export const panelAccessOf = ({
  status,
  data,
  error,
}: {
  status: QueryStatus;
  data: MeView | undefined;
  error: Error | null;
}): PanelAccess => ACCESS_OF_STATUS[status](data, error);
