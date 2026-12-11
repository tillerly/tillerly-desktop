import { useChangeOfPerson } from '@/lib/query/use-change-of-person';
import { signIn, signOut } from './api';

// Signing in or out changes who is asking, and so every read.
export const useSignIn = () => useChangeOfPerson(signIn);

export const useSignOut = () => useChangeOfPerson(signOut);
