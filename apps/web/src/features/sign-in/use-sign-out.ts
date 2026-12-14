import { useNavigate } from 'react-router';
import { SIGN_IN_PATH } from '@/lib/pages/paths/sign-in';
import { useSignOut } from './queries';

// Signing out, then the sign-in page: the way out of the frame and of the page of a person of no
// organization. Its pending state and its refusal are the caller's to show, beside the control.
export const useSignOutToSignIn = () => {
  const signOut = useSignOut();
  const navigate = useNavigate();
  return {
    signOut: () =>
      signOut.mutate(undefined, { onSuccess: () => navigate(SIGN_IN_PATH, { replace: true }) }),
    isPending: signOut.isPending,
    error: signOut.error,
  };
};
