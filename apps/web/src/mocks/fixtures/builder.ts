import { ADA } from './members';
import type {
  BuilderStep,
  BuilderStepDetail,
  BuilderStepState,
  BuilderStepView,
  BuilderTicketDetailView,
} from '@tillerly/contracts/builder/builder.types';
import type {
  ProjectTicketRepository,
  ProjectTicketView,
  SiteAccount,
} from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import type {
  TrackerAccount,
  TrackerSprint,
} from '@tillerly/contracts/connectors/trackers/trackers.types';

const FLOW: readonly BuilderStep[] = [
  'plan',
  'publish',
  'resolve',
  'pull_request',
  'ci',
  'qa',
  'merge',
];

// The Builder of the dashboard's tests, typed by the contract: a Builder ticket and its seven
// Steps, a planned one, and a ticket of the projects with its repositories, code hosts, sprints and
// the member's accounts.
//
// The seven Steps of a Builder ticket: pending but for the ones given.
export const steps = (
  states: Partial<Record<BuilderStep, BuilderStepState>> = {},
): BuilderStepView[] =>
  FLOW.map((step) => ({
    step,
    state: states[step] ?? 'pending',
    attempt: 0,
    detail: {},
    startedAt: null,
    finishedAt: null,
  }));

const sessionDetail = (runId: string | undefined): BuilderStepDetail =>
  runId === undefined ? {} : { runId };

// The Steps given, those a session worked on holding its session's id.
export const withSessions = (
  views: BuilderStepView[],
  runs: Partial<Record<BuilderStep, string>>,
): BuilderStepView[] =>
  views.map((view) => ({
    step: view.step,
    state: view.state,
    attempt: view.attempt,
    detail: sessionDetail(runs[view.step]),
    startedAt: view.startedAt,
    finishedAt: view.finishedAt,
  }));

export const builderTicket = (
  overrides: Partial<BuilderTicketDetailView> = {},
): BuilderTicketDetailView => ({
  id: 'bt-1423',
  owner: ADA,
  // Her own: she may reassign it.
  reassignable: true,
  key: 'PAYX-1423',
  summary: 'Round the last instalment down like the others',
  projectId: 'project-checkout',
  projectName: 'acme-loan-checkout-web',
  origin: 'started',
  planId: 'plan-1423',
  planTicket: null,
  status: 'active',
  currentStep: 'plan',
  steps: steps({ plan: 'running' }),
  qaDoneCommit: null,
  deliveryTicket: null,
  createdAt: '2026-10-02T09:00:00.000Z',
  updatedAt: '2026-10-02T09:00:00.000Z',
  timeline: [],
  ...overrides,
});

// A ticket of a plan of Plans, put in the Builder by its implementation (D80): the second ticket of its plan, a
// resolver working on it.
export const plannedBuilderTicket = (
  overrides: Partial<BuilderTicketDetailView> = {},
): BuilderTicketDetailView =>
  builderTicket({
    id: 'bt-1502',
    key: 'PAYX-1502',
    summary: 'expose the plan duration on the drawer',
    origin: 'planned',
    planId: 'plan-drawer',
    planTicket: { planId: 'plan-drawer', position: 2, planTitle: 'Plan duration in the drawer' },
    currentStep: 'resolve',
    steps: steps({ plan: 'done', publish: 'done', resolve: 'running' }),
    ...overrides,
  });

// The tickets of the projects, read from their trackers.

// The code hosts of their repositories, as the API's catalogue names them.
export const ON_BITBUCKET = { key: 'bitbucket', name: 'Bitbucket' };
export const ON_GITHUB = { key: 'github', name: 'GitHub' };

export const CHECKOUT: ProjectTicketRepository = {
  id: 'p-checkout',
  name: 'acme-loan-checkout-web',
  read: true,
  codeHost: ON_BITBUCKET,
};

export const INSTALMENTS: ProjectTicketRepository = {
  id: 'p-instalments',
  name: 'acme-instalments-api',
  read: true,
  codeHost: ON_GITHUB,
};

// A project of the tickets' tracker project whose filter reads none of them — its label mistyped,
// say —: a ticket can start there all the same (D132).
export const MERCHANTS: ProjectTicketRepository = {
  id: 'p-merchants',
  name: 'acme-merchant-services-api',
  read: false,
  codeHost: ON_BITBUCKET,
};

export const SPRINT_41: TrackerSprint = { id: 141, name: 'PAYX Sprint 41', state: 'closed' };
export const SPRINT_42: TrackerSprint = { id: 142, name: 'PAYX Sprint 42', state: 'active' };
export const SPRINT_43: TrackerSprint = { id: 143, name: 'PAYX Sprint 43', state: 'future' };

// The account of the Jira token.
export const ME: TrackerAccount = { id: '712020:4f1c-marta', name: 'Marta Rossi' };

// The viewer's account on the site of the tickets read (projectTicket's): theirs there.
export const MY_ACCOUNTS: SiteAccount[] = [
  { tracker: 'jira', siteUrl: 'https://acme.atlassian.net', account: ME },
];

export const projectTicket = (overrides: Partial<ProjectTicketView> = {}): ProjectTicketView => ({
  key: 'PAYX-1423',
  summary: 'acme-loan-checkout-web | Round the last instalment down like the others',
  status: 'To Do',
  statusCategory: 'todo',
  projectKey: 'PAYX',
  issueType: 'Bug',
  isEpic: false,
  priority: 'High',
  assignee: ME.name,
  assigneeId: ME.id,
  labels: ['payx'],
  components: [],
  updated: '2026-09-30T16:42:00.000Z',
  sprints: [SPRINT_42],
  epicKey: 'PAYX-1300',
  epicSummary: 'Instalment rounding at checkout',
  sprint: SPRINT_42,
  site: {
    tracker: 'jira',
    siteUrl: 'https://acme.atlassian.net',
    ticketUrlTemplate: { template: 'https://acme.atlassian.net/browse/{key}', keyPattern: null },
  },
  repositories: [CHECKOUT],
  newBranch: 'fix/PAYX-1423',
  plan: null,
  builder: null,
  tracked: null,
  ...overrides,
});
