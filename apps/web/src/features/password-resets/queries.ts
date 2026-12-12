import { useMutation } from '@tanstack/react-query';
import { useChangeOfPerson } from '@/lib/query/use-change-of-person';
import { askPasswordReset, setPasswordByReset } from './api';

// A password's reset by email: asked, then the new password set, which signs the person in.
//
// A reset asked changes nothing the dashboard reads: no one is signed in.
export const useAskPasswordReset = () => useMutation({ mutationFn: askPasswordReset });

// The new password set signs the person in: who is asking changes, and so every read.
export const useSetNewPassword = () => useChangeOfPerson(setPasswordByReset);
