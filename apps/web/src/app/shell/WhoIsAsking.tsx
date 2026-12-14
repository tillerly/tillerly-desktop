import type { ReactElement } from 'react';
import { Navigate, useLocation } from 'react-router';
import { MeNotReadPage, useMe, viewerAccessOf, type KnownAccess } from '@/features/members';
import { signInStateOf } from '@/features/sign-in';
import { SIGN_IN_PATH } from '@/lib/pages/paths/sign-in';
import { Loading } from '@tillerly/ui/molecules/Loading';

// Who is asking, read before the members' frame is drawn: nothing is shown, read or redirected before
// it is known. Signed in as nobody, the sign-in page, which leads
// back here once signed in (D115); when it cannot be read, nothing but that. Once known, the frame
// the caller draws for it.
export const WhoIsAsking = ({ children }: { children: (access: KnownAccess) => ReactElement }) => {
  const me = useMe();
  const { pathname, search } = useLocation();
  const access = viewerAccessOf(me);
  if (access === 'pending') {
    return <Loading />;
  }
  if (access === 'signedOut') {
    return <Navigate to={SIGN_IN_PATH} replace state={signInStateOf(`${pathname}${search}`)} />;
  }
  if (access === 'failed') {
    return <MeNotReadPage error={me.error} onRetry={() => void me.refetch()} />;
  }
  return children(access);
};
