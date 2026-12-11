import { ACME_IDS } from '../world/world.constants';

// Where the fake's control answers, as the fake vendors' (e2e/vendors/vendors.constants.ts).
export const CONTROL_PATH = '/_control';

// The words of a job /_control/jobs asks for when the test names none.
export const CONTROL_JOB_PROMPT = 'Say hello from the fake control plane.';

// The refusal of /_control/jobs for an email no person of the world has.
export const NO_SUCH_PERSON = { code: 'NO_SUCH_PERSON', message: 'No person of the world has it' };

// The projects a job /_control/jobs asks may name: the acme world's own, never a project of the
// person running the fake: a job's remote is what the Runner finds a clone by, so a project the world does not hold could point a session at a real
// clone. A job of no project (a plan's) names none.
export const EXAMPLE_PROJECT_IDS: ReadonlySet<string> = new Set([
  ACME_IDS.storefront,
  ACME_IDS.ledger,
]);

// The refusal of a job naming another project.
export const NOT_AN_EXAMPLE_PROJECT = {
  code: 'NOT_AN_EXAMPLE_PROJECT',
  message: "A job of the fake's control names one of the example's projects, or none",
} as const;
