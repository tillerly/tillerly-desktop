import { ADA } from './members';
import type {
  BuilderStep,
  BuilderStepDetail,
  BuilderStepView,
  BuilderStepViewState,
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
// Whether a test names a field of a fixture — null included.
const names = <T extends object, K extends keyof T>(
  overrides: Partial<T>,
  key: K,
): overrides is Partial<T> & Pick<T, K> => key in overrides;

// The value of a field a test named.
const valueOf = <T, K extends keyof T>(named: Pick<T, K>, key: K): T[K] => named[key];

// A field of a fixture: the one the test names, else its default (no spread).
const given = <T extends object, K extends keyof T>(
  overrides: Partial<T>,
  key: K,
  fallback: T[K],
): T[K] => (names(overrides, key) ? valueOf<T, K>(overrides, key) : fallback);

// The seven Steps of a Builder ticket: pending but for the ones given; a queued one waits for the
// reason given, if any (D219).
export const steps = (
  states: Partial<Record<BuilderStep, BuilderStepViewState>> = {},
  blockedReason: string | null = null,
): BuilderStepView[] =>
  FLOW.map((step) => ({
    step,
    state: states[step] ?? 'pending',
    blockedReason: states[step] === 'queued' ? blockedReason : null,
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
    blockedReason: view.blockedReason,
    attempt: view.attempt,
    detail: sessionDetail(runs[view.step]),
    startedAt: view.startedAt,
    finishedAt: view.finishedAt,
  }));

// A Builder ticket: the base's fields, but those the test names.
const ticketOf = (
  base: BuilderTicketDetailView,
  overrides: Partial<BuilderTicketDetailView>,
): BuilderTicketDetailView => ({
  id: given(overrides, 'id', base.id),
  owner: given(overrides, 'owner', base.owner),
  reassignable: given(overrides, 'reassignable', base.reassignable),
  key: given(overrides, 'key', base.key),
  summary: given(overrides, 'summary', base.summary),
  projectId: given(overrides, 'projectId', base.projectId),
  projectName: given(overrides, 'projectName', base.projectName),
  origin: given(overrides, 'origin', base.origin),
  planId: given(overrides, 'planId', base.planId),
  planTicket: given(overrides, 'planTicket', base.planTicket),
  status: given(overrides, 'status', base.status),
  currentStep: given(overrides, 'currentStep', base.currentStep),
  steps: given(overrides, 'steps', base.steps),
  qaDoneCommit: given(overrides, 'qaDoneCommit', base.qaDoneCommit),
  deliveryTicket: given(overrides, 'deliveryTicket', base.deliveryTicket),
  createdAt: given(overrides, 'createdAt', base.createdAt),
  updatedAt: given(overrides, 'updatedAt', base.updatedAt),
  timeline: given(overrides, 'timeline', base.timeline),
});

const STARTED_TICKET: BuilderTicketDetailView = {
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
};

export const builderTicket = (
  overrides: Partial<BuilderTicketDetailView> = {},
): BuilderTicketDetailView => ticketOf(STARTED_TICKET, overrides);

// A ticket of a plan of Plans, put in the Builder by its implementation (D80): the second ticket of its plan, a
// resolver working on it.
const PLANNED_TICKET = ticketOf(STARTED_TICKET, {
  id: 'bt-1502',
  key: 'PAYX-1502',
  summary: 'expose the plan duration on the drawer',
  origin: 'planned',
  planId: 'plan-drawer',
  planTicket: { planId: 'plan-drawer', position: 2, planTitle: 'Plan duration in the drawer' },
  currentStep: 'resolve',
  steps: steps({ plan: 'done', publish: 'done', resolve: 'running' }),
});

export const plannedBuilderTicket = (
  overrides: Partial<BuilderTicketDetailView> = {},
): BuilderTicketDetailView => ticketOf(PLANNED_TICKET, overrides);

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

const PROJECT_TICKET: ProjectTicketView = {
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
};

export const projectTicket = (overrides: Partial<ProjectTicketView> = {}): ProjectTicketView => ({
  key: given(overrides, 'key', PROJECT_TICKET.key),
  summary: given(overrides, 'summary', PROJECT_TICKET.summary),
  status: given(overrides, 'status', PROJECT_TICKET.status),
  statusCategory: given(overrides, 'statusCategory', PROJECT_TICKET.statusCategory),
  projectKey: given(overrides, 'projectKey', PROJECT_TICKET.projectKey),
  issueType: given(overrides, 'issueType', PROJECT_TICKET.issueType),
  isEpic: given(overrides, 'isEpic', PROJECT_TICKET.isEpic),
  priority: given(overrides, 'priority', PROJECT_TICKET.priority),
  assignee: given(overrides, 'assignee', PROJECT_TICKET.assignee),
  assigneeId: given(overrides, 'assigneeId', PROJECT_TICKET.assigneeId),
  labels: given(overrides, 'labels', PROJECT_TICKET.labels),
  components: given(overrides, 'components', PROJECT_TICKET.components),
  updated: given(overrides, 'updated', PROJECT_TICKET.updated),
  sprints: given(overrides, 'sprints', PROJECT_TICKET.sprints),
  epicKey: given(overrides, 'epicKey', PROJECT_TICKET.epicKey),
  epicSummary: given(overrides, 'epicSummary', PROJECT_TICKET.epicSummary),
  sprint: given(overrides, 'sprint', PROJECT_TICKET.sprint),
  site: given(overrides, 'site', PROJECT_TICKET.site),
  repositories: given(overrides, 'repositories', PROJECT_TICKET.repositories),
  newBranch: given(overrides, 'newBranch', PROJECT_TICKET.newBranch),
  plan: given(overrides, 'plan', PROJECT_TICKET.plan),
  builder: given(overrides, 'builder', PROJECT_TICKET.builder),
  tracked: given(overrides, 'tracked', PROJECT_TICKET.tracked),
});
