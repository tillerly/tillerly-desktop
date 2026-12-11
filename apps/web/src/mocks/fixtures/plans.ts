import { ADA } from './members';
import { projectView } from '@/mocks/fixtures/workspace';
import type { AssigneeView, PlanAssigneesView } from '@tillerly/contracts/reassign/reassign.types';
import type {
  PlanAdrView,
  PlanDetailView,
  PlanDomainTermView,
  PlanMessageView,
  PlanQuestionView,
  PlanRepositoryView,
  PlanSummaryView,
  PlanTicketView,
} from '@tillerly/contracts/plans/plans.types';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';
import type { WorkspaceSettings } from '@tillerly/contracts/settings/settings.types';

// The fixtures of the plans feature's tests, typed by the contract: a fixture that drifts from a
// view fails the type-check before it fails a test. Imported by the tests only.

export const JIRA_SITE = 'https://acme.atlassian.net';

export const CHECKOUT: PlanRepositoryView = {
  id: 'project-checkout',
  name: 'acme-loan-checkout-web',
  path: '/Users/you/projects/acme-loan-checkout-web',
  codeHostRepo: 'acme/acme-loan-checkout-web',
  enabled: true,
  present: true,
};

export const INSTALMENTS: PlanRepositoryView = {
  id: 'project-instalments',
  name: 'acme-instalments-api',
  path: '/Users/you/projects/acme-instalments-api',
  codeHostRepo: 'acme/acme-instalments-api',
  enabled: true,
  present: true,
};

export const SETTINGS: WorkspaceSettings = {
  reposRoot: '/Users/you/projects',
  projectsSource: 'folder',
};

export const project = (overrides: Partial<ProjectView> = {}): ProjectView =>
  projectView({
    id: CHECKOUT.id,
    name: CHECKOUT.name,
    path: CHECKOUT.path,
    codeHostRepo: CHECKOUT.codeHostRepo,
    ...overrides,
  });

export const PROJECTS: ProjectView[] = [
  project({ id: 'project-merchant', name: 'acme-merchant-portal', enabled: false }),
  project(),
  project({
    id: INSTALMENTS.id,
    name: INSTALMENTS.name,
    path: INSTALMENTS.path,
    codeHostRepo: INSTALMENTS.codeHostRepo,
  }),
  project({ id: 'project-backoffice', name: 'acme-legacy-backoffice', present: false }),
];

export const planTicket = (overrides: Partial<PlanTicketView> = {}): PlanTicketView => ({
  id: 'ticket-refund-badge',
  position: 1,
  origin: 'planned',
  projectId: CHECKOUT.id,
  projectName: CHECKOUT.name,
  codeHostRepo: CHECKOUT.codeHostRepo,
  type: 'story',
  title: 'show the refund status on the order summary',
  impactedService: 'checkout-web',
  storyPoints: 3,
  priority: 'Medium',
  description:
    '## Context\n\nThe customer cannot see whether a refund was issued.\n\n## Changes\n\n- Read the refund status from **instalments-api**',
  blockedBy: [],
  trackerSummary:
    '[Payments] loan-checkout-web | checkout-web | T1 - show the refund status on the order summary',
  ticketKey: null,
  publishError: null,
  publishedAt: null,
  changedAt: null,
  implementation: {
    state: 'draft',
    waitingFor: [],
    runId: null,
    pullRequestId: null,
    pullRequestUrl: null,
  },
  ...overrides,
});

export const planAdr = (overrides: Partial<PlanAdrView> = {}): PlanAdrView => ({
  id: 'adr-refund-source',
  title: 'Read the refund status from the instalments API',
  tags: ['refund', 'data-model'],
  body: '## Context\n\nThe checkout has no refund data of its own.',
  pageUrl: null,
  publishError: null,
  publishedAt: null,
  ...overrides,
});

export const planTerm = (overrides: Partial<PlanDomainTermView> = {}): PlanDomainTermView => ({
  id: 'term-refund-status',
  term: 'Refund status',
  definition: 'Where the refund of an order is: requested, issued or declined.',
  publishError: null,
  publishedAt: null,
  ...overrides,
});

export const planMessage = (overrides: Partial<PlanMessageView> = {}): PlanMessageView => ({
  id: 'message-brief',
  role: 'user',
  content: 'Show the refund status on the checkout order summary.',
  runId: 'run-turn-1',
  createdAt: '2026-10-01T08:12:00.000Z',
  ...overrides,
});

// An open question of the planner, about the refund badge.
export const planQuestion = (overrides: Partial<PlanQuestionView> = {}): PlanQuestionView => ({
  id: 'question-badge',
  runId: 'run-turn-1',
  question: 'Which colour does a declined refund take?',
  recommendation: 'Grey, as a closed refund',
  why: 'The order summary shows closed states in grey.',
  options: ['Red, as an error'],
  status: 'open',
  answer: null,
  askedAt: '2026-10-01T08:14:00.000Z',
  answeredAt: null,
  ...overrides,
});

export const planSummary = (overrides: Partial<PlanSummaryView> = {}): PlanSummaryView => ({
  id: 'plan-refunds',
  owner: ADA,
  // Her own: she may reassign it.
  reassignable: true,
  title: 'Show the refund status at checkout',
  status: 'draft',
  epicKey: null,
  createEpic: true,
  repositories: [CHECKOUT],
  documentationProjectId: null,
  builderTicket: null,
  publishesIn: null,
  // Nothing left out unless a test says so: the page publishes every draft.
  documentationLeftOut: { adrs: 0, domainTerms: 0 },
  tickets: { total: 3, published: 1, changed: 0, merged: 0 },
  openQuestions: 0,
  adrs: { total: 1, published: 0 },
  domainTerms: { total: 1, published: 0 },
  activeRun: null,
  implementationRequestedAt: null,
  planningCostUsd: 1.84,
  implementationCostUsd: 0.37,
  createdAt: '2026-09-30T09:00:00.000Z',
  updatedAt: new Date(Date.now() - 3 * 3_600_000).toISOString(),
  ...overrides,
});

export const planDetail = (overrides: Partial<PlanDetailView> = {}): PlanDetailView => ({
  ...planSummary(),
  summary: null,
  publishedAt: null,
  messages: [planMessage()],
  questions: [],
  ticketDrafts: [planTicket()],
  adrDrafts: [],
  domainTermDrafts: [],
  ...overrides,
});

// Who can take a plan (Reassign): Lucia, her Runner connected; Paolo, who lacks a repository of it;
// Sara, her Runner offline.
const LUCIA: AssigneeView = {
  id: 'member-lucia',
  name: 'Lucia Bianchi',
  teams: ['Payments'],
  runnerOnline: true,
  missingRepositories: [],
};

export const planAssignees = (overrides: Partial<PlanAssigneesView> = {}): PlanAssigneesView => ({
  title: 'Show the refund status at checkout',
  moves: { builderTickets: 1, deliveryTickets: 1, humanActions: 0, queuedSessions: 2 },
  running: false,
  assignees: [
    LUCIA,
    {
      id: 'member-paolo',
      name: 'Paolo Verdi',
      teams: ['Payments'],
      runnerOnline: false,
      missingRepositories: ['acme/payments'],
    },
    {
      id: 'member-sara',
      name: 'Sara Neri',
      teams: ['Payments', 'Checkout'],
      runnerOnline: false,
      missingRepositories: [],
    },
  ],
  ...overrides,
});
