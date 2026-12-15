import type { z } from 'zod';
import type { DesktopStartPhase } from '../../protocol/desktop/bridge/bridge.types';
import type { localSignInBodySchema } from './local-api.validators';

// What a read of this machine's API's state leads the application to do (D184): install its
// service — not installed, or stopped —, restart it on the application's version,
// wait while it starts, say that it waits for the system's keychain, use it once it answers, or say
// that its start failed.
export type LocalApiStep = 'install' | 'restart' | 'wait' | 'keychain' | 'ready' | 'failed';

// Where the main process reads the local secret from: the system's keychain, or the end-to-end
// tests' file.
export type LocalSecretKind = 'system' | 'test_file';

// The local sign-in's body: the local secret.
export type LocalSignInBody = z.infer<typeof localSignInBodySchema>;

// Where this machine's API's start is: every phase the window is told but the sign-in's refusal,
// which is the sign-in's (LocalSignInService).
export type LocalApiPhase = Exclude<DesktopStartPhase, 'sign_in_refused'>;

// Where the local sign-in is (SIGN_IN_MOVES).
export type LocalSignInPhase = 'waiting' | 'signing_in' | 'signed_in' | 'refused';
