import { useMutation } from '@tanstack/react-query';
import { useChangeOfPerson } from '@/lib/query/use-change-of-person';
import { register, verifyRegistration } from './api';

// A registration: asked, then its code verified, which signs the person in.
//
// A registration asked changes nothing the dashboard reads: no one is signed in yet.
export const useRegister = () => useMutation({ mutationFn: register });

// Its code verified signs the person in: who is asking changes, and so every read.
export const useVerifyRegistration = () => useChangeOfPerson(verifyRegistration);
