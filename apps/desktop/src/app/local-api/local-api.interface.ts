import type { ApiServiceReport, ApiStep } from '../../service/api/api-service.types';
import type { StartFailure } from '../../bridge/bridge.types';
import type {
  LocalApiPhase,
  LocalApiStep,
  LocalSecretKind,
  LocalSignInPhase,
} from './local-api.types';

// What a read of this machine's API knows: whether the application is installed, its version,
// the service's report (null when it could not be read), the API's URL once it is the loopback's,
// whether the API answers there, and the steps already taken at this start — install and restart are
// each asked once.
export interface LocalApiFacts {
  packaged: boolean;
  version: string;
  report: ApiServiceReport | null;
  url: string | null;
  answers: boolean;
  taken: ReadonlySet<LocalApiStep>;
  // Whether the step last asked of the service was refused (an install launchd did not take).
  refused: boolean;
  // Whether Try again's command is on its way: the failure read meanwhile is the one it was asked of.
  retrying: boolean;
}

// A step of the API's service the system refused, and what the failed start says of it.
export interface RefusedStep {
  step: ApiStep;
  failure: StartFailure;
}

// A row of what a read leads to: the step of the first row that holds.
export interface LocalApiRule {
  holds: (facts: LocalApiFacts) => boolean;
  step: LocalApiStep;
}

// What chooses where the local secret is read: whether the application is installed, and the test
// keychain's file the environment names.
export interface LocalSecretFacts {
  packaged: boolean;
  testKeychain: string | null;
}

export interface LocalSecretRule {
  holds: (facts: LocalSecretFacts) => boolean;
  kind: LocalSecretKind;
}

// What the local sign-in was answered: its status, the token it carries on a 204, the code of a
// refusal (LOCAL_SECRET_REFUSED…), none when its body says none.
export interface LocalSignInAnswer {
  status: number;
  token: string | null;
  code: string | null;
}

// This machine's API's start: its phase, what failed when it failed, the application's version.
export interface LocalApiStart {
  phase: LocalApiPhase;
  failure: StartFailure | null;
  version: string;
}

// The local sign-in: its phase, and the first line of why it was refused when it was.
export interface LocalSignIn {
  phase: LocalSignInPhase;
  refusal: string | null;
}

// What the window is told of a start depends on: whether the control plane is this machine's
// API, and where the local sign-in is.
export interface ShownStartFacts {
  thisMachine: boolean;
  signIn: LocalSignIn;
}
