import { DEFAULT_TRIAGE_WINDOW_HOURS } from '@tillerly/contracts/triage-schedules/triage-schedules.constants';
import { ACME_IDS, ACME_REPOSITORIES } from '../world/world.constants';
import type { ExampleBranch, ExampleProject, ExampleRepository } from './projects.interface';

// The refusals of a project, as the API names them (ProjectNotFound).
export const PROJECT_NOT_FOUND = 'PROJECT_NOT_FOUND';

// The example person's repositories folder, on their machine (D45): where a folder's projects are.
export const EXAMPLE_REPOS_ROOT = '/home/robin/code';

// The branch every example repository's work starts from.
export const MAIN_BRANCH = 'main';

// The code host the example's projects are on, by its connector's key and its name.
export const EXAMPLE_CODE_HOST = { key: 'github', name: 'GitHub' } as const;

// The example's projects of Acme: the storefront, on Jira's ACME project, and the ledger.
export const ACME_PROJECTS: readonly ExampleProject[] = [
  {
    id: ACME_IDS.storefront,
    name: 'storefront',
    repository: ACME_REPOSITORIES.storefront,
    enabled: true,
    triageEveryHours: 4,
    openTickets: 2,
    openHumanActions: 1,
    lastTriageHoursAgo: 3,
  },
  {
    id: ACME_IDS.ledger,
    name: 'ledger',
    repository: ACME_REPOSITORIES.ledger,
    enabled: true,
    triageEveryHours: null,
    openTickets: 1,
    openHumanActions: 0,
    lastTriageHoursAgo: null,
  },
];

// The label that narrows the example's tickets on its tracker's project (ACME_TRACKER_PROJECT).
export const ACME_TICKETS_LABEL = 'tillerly';

// A ticket's page on its tracker's site, after the site's URL: its key in the slot.
export const TICKET_PAGE = '/browse/{key}';

// The window a triage reads when its member chose none.
export const EXAMPLE_TRIAGE_WINDOW_HOURS = DEFAULT_TRIAGE_WINDOW_HOURS;

// The repositories of the code host the import dialog lists: the two projects', and two more.
export const ACME_IMPORTABLE: readonly ExampleRepository[] = [
  { slug: ACME_REPOSITORIES.storefront, daysAgo: 1 },
  { slug: ACME_REPOSITORIES.ledger, daysAgo: 2 },
  { slug: 'acme/payments-api', daysAgo: 5 },
  { slug: 'acme/docs', daysAgo: 30 },
];

// The branches of an example repository (D120), the most recently committed first; one with an open
// pull request.
export const EXAMPLE_BRANCHES: readonly ExampleBranch[] = [
  { name: 'feature/checkout-retry', hoursAgo: 2, pullRequestId: 42 },
  { name: MAIN_BRANCH, hoursAgo: 6, pullRequestId: null },
  { name: 'develop', hoursAgo: 30, pullRequestId: null },
];

// The prompt of a triage started by hand from Settings › Projects.
export const TRIAGE_BY_HAND_PROMPT = 'Triage the errors of the last day of this project.';
