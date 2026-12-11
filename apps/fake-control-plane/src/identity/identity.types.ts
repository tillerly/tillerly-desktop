import type { SignInKind } from '@tillerly/contracts/sign-ins/sign-ins.types';
import type { FakeCall } from '../http/http.interface';

// The headers a sign-in begun of each kind answers with: the browser's cookie, or the desktop's
// token in a header of its own and no cookie.
export type SignInAnswers = Record<SignInKind, (token: string) => ReadonlyMap<string, string>>;

// The part of a call a sign-in begun or ended reads and writes: its headers, and its answer's.
export type SignInCall = Pick<FakeCall<object, object>, 'headers' | 'setAnswerHeader'>;
