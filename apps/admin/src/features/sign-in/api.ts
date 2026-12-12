import type { SignInBody } from '@tillerly/contracts/sign-ins/sign-ins.types';
import { http } from '@/lib/http/client';

// The requests of signing in to the control panel and out of it (D115).
//
// The sign-in's token travels in its cookie only, which the browser keeps and sends: no answer
// carries it (D115).
export const signIn = (body: SignInBody) => http.post<void>('/sign-in', body);

export const signOut = () => http.delete<void>('/sign-in');
