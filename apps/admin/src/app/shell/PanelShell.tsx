import type { MeView } from '@tillerly/contracts/members/members.types';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { Navigate, useLocation } from 'react-router';
import { MeNotReadPage, panelAccessOf, useMe, type PanelAccess } from '@/features/members';
import { SIGN_IN_PATH, signInStateOf } from '@/features/sign-in';
import { Loading } from '@tillerly/ui/molecules/Loading';
import { PanelFrame } from './PanelFrame';
import { ToDashboard } from './ToDashboard';

// Signed in as nobody: the panel's sign-in page, which leads back to the page asked once signed in
// (D115).
const ToSignIn = () => {
  const { pathname, search } = useLocation();
  return <Navigate to={SIGN_IN_PATH} replace state={signInStateOf(`${pathname}${search}`)} />;
};

// What the panel draws for each answer to who is asking (D116): nothing while it is read, its frame for
// a super admin, the dashboard for anyone else. The read is handed down, never read again below: a
// second reader mounting on a failed read would read it again, and the page would flicker between
// Loading and the failure.
const PANEL_OF: Record<PanelAccess, (me: UseQueryResult<MeView>) => ReactElement> = {
  pending: () => <Loading />,
  signedOut: () => <ToSignIn />,
  failed: (me) => <MeNotReadPage error={me.error} onRetry={() => void me.refetch()} />,
  member: () => <ToDashboard />,
  superAdmin: () => <PanelFrame />,
};

// The frame the control panel's pages render in, once who is asking is known: nothing is shown, read
// or redirected before.
export const PanelShell = () => {
  const me = useMe();
  return PANEL_OF[panelAccessOf(me)](me);
};
