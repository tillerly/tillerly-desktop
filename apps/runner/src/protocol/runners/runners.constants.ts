import { MINUTE_MS } from '../common/common.constants';

// The Runner's package, its command, and the oldest Node it runs on: the CommonJS that can load
// NestJS 12. Its package.json says the same (package.spec.ts holds them together). The package is
// Tillerly Desktop's part, never published on its own (D171, D187): a person reaches the Runner through
// the application, which brings its runtime.
export const RUNNER_SCOPE = '@tillerly';
export const RUNNER_PACKAGE = `${RUNNER_SCOPE}/runner`;
export const RUNNER_BIN = 'tillerly-runner';

// The command that makes the Runner a service of its user (D78), from a terminal: the CLI's own words.
export const RUNNER_SERVICE_INSTALL = `${RUNNER_BIN} service install`;
export const RUNNER_NODE_MIN = '22.12';

// What a Runner too old for its control plane is told to do, by the API's refusals and its own (D117,
// D137, D187): the application updated brings the Runner updated.
export const RUNNER_UPDATE = 'update Tillerly Desktop, then open it again';

// The longest machine name a Runner may send.
export const RUNNER_NAME_MAX = 100;

// A pairing stays valid while its Runner keeps asking for it, and this long after it last asked
// (D75): the Runner prints one code for as long as it waits, and a code nobody waits for goes.
export const PAIRING_IDLE_MS = MINUTE_MS;

// A Runner waiting to be paired asks whether its member approved it this often (D75): well within
// PAIRING_IDLE_MS, which its asking renews, and soon enough that it connects within seconds.
export const PAIRING_ASK_EVERY_MS = PAIRING_IDLE_MS / 20;

// The refusals of a Runner the API answers and the Runner reacts to — of its token (RunnerTokenGuard),
// of its hello (RunnersService.greet) —, by RunnerConnectionService.refusals: one statement of the wire,
// read by both.
export const RUNNER_REFUSALS = {
  notPaired: 'RUNNER_NOT_PAIRED',
  revoked: 'RUNNER_REVOKED',
  // Its wire is older than the API accepts (D117): it prints how to update itself and ends.
  tooOld: 'RUNNER_TOO_OLD',
} as const;
