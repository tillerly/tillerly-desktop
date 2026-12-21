import { z } from 'zod';
import {
  BRANCH_NAME_MAX,
  BRANCH_QUERY_MAX,
  PAGE_CURSOR_MAX,
  CODE_HOST_KEY_MAX,
  IMPORT_QUERY_MAX,
  MAX_IMPORT,
} from './projects.constants';
import { BASE_BRANCH_NAME } from '@tillerly/runner/protocol/projects/projects.constants';
import { projectsSourceSchema } from '@tillerly/runner/protocol/settings/settings.validators';
import {
  triageBodySchema,
  triageWindowHoursSchema,
} from '../triage-schedules/triage-schedules.validators';
import { runnerAnswerSchema } from '../runners/runners.validators';
import { codeHostChoiceSchema } from '../connectors/code-hosts/code-hosts.validators';
import {
  ticketTrackerSchema,
  ticketUrlTemplateSchema,
} from '../connectors/trackers/trackers.validators';
import { runTriggerSchema } from '../runs/runs.validators';

// The project of a tracker a project's tickets are in, such as PAYX on Jira, or a repository, owner/name:
// one word. Each tracker's own form of it is its refusal (TicketTracker.projectKeyRefusalOf).
const ticketProjectKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^\S+$/, 'one word, with no space');

// The connector a project uses in a role: one the code integrates for it (connectors/integrations).
const projectConnectionBodySchema = z.object({ connectorId: z.string().trim().min(1) });

// Where a project's tickets are: the tracker's site (its connector), the tracker's project, and the
// label that narrows them, optional (empty: none). No project is the one its tracker reads for its
// repository — a repository's own issues — or none, and the project is then not read.
export const ticketsConnectionBodySchema = projectConnectionBodySchema.extend({
  projectKey: ticketProjectKeySchema.nullable(),
  label: z.string().trim().max(255).nullable(),
});

// A page of a project's documentation, which the agents are told to open: an https URL only, so
// that no other scheme (javascript:, file:, plain http) reaches a prompt or a link.
const documentationPageSchema = z.url({
  protocol: /^https$/,
  error: 'an https URL',
});

// Where a project's ADRs and domain model are: the documentation's connector, and the URL of
// the index of its ADRs (each ADR a child page of it) and of its domain model page, each optional
// (null: none).
const documentationConnectionBodySchema = projectConnectionBodySchema.extend({
  adrLocation: documentationPageSchema.nullable(),
  domainLocation: documentationPageSchema.nullable(),
});

// The connectors of a project by role; null removes one, a role left out is kept as it is.
export const projectConnectionsBodySchema = z.object({
  tickets: ticketsConnectionBodySchema.nullable().optional(),
  documentation: documentationConnectionBodySchema.nullable().optional(),
  logs: projectConnectionBodySchema.nullable().optional(),
});

// The branch a project's work starts from, as its member chooses it (D120): one git takes as a branch
// (BASE_BRANCH_NAME, what the Runner lets reach git).
const baseBranchNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(BRANCH_NAME_MAX)
  .regex(BASE_BRANCH_NAME, 'a branch such as main');

export const updateProjectBodySchema = z.object({
  enabled: z.boolean().optional(),
  // The base branch its member chose, which a scan and an import never overwrite (D120); null to
  // follow the one they read again.
  chosenBaseBranch: baseBranchNameSchema.nullable().optional(),
  connectors: projectConnectionsBodySchema.optional(),
  // The member's triage schedule of the project (D39): the triage schedules' own schema.
  triage: triageBodySchema.optional(),
  // New comments on the pull requests of its tickets start a review, and a comment on its tracker
  // follows up a ticket that waits for a human or whose pull request is open (D82).
  followComments: z.boolean().optional(),
});

// A page of a list of the code host's after the first: the nextCursor of the page before, opaque —
// its adapter writes and reads it; none for the first.
const pageCursorSchema = z.string().trim().min(1).max(PAGE_CURSOR_MAX).optional();

// A search of a project's branches on its code host, to choose its base branch (D120): by name, a
// page at a time.
export const branchesQuerySchema = z.object({
  query: z.string().trim().max(BRANCH_QUERY_MAX).default(''),
  cursor: pageCursorSchema,
});

// A code host by the key of its connector, as the import names the one it reads.
const codeHostKeySchema = z.string().trim().min(1).max(CODE_HOST_KEY_MAX);

// A search of the code host's repositories to import: by name, a page at a time, on the code host
// chosen — the first the member has a credential on, when none is.
export const importableQuerySchema = z.object({
  codeHost: codeHostKeySchema.optional(),
  query: z.string().trim().max(IMPORT_QUERY_MAX).default(''),
  cursor: pageCursorSchema,
});

// A repository of the code host by its slug, as the dashboard names one to import: segments of
// letters, digits, '_', '-' and '.', none of them only dots (the slug goes into the code host's URL).
const repositorySlugSchema = z
  .string()
  .trim()
  .regex(/^[\w.-]+(?:\/[\w.-]+)+$/, 'a repository such as acme/payments-api')
  .refine((slug) => slug.split('/').every((segment) => !/^\.+$/.test(segment)), {
    error: 'a repository such as acme/payments-api',
  });

// The repositories to import, each read from the code host; one named twice is imported once.
export const importBodySchema = z.object({
  codeHost: codeHostKeySchema,
  repositories: z
    .array(repositorySlugSchema)
    .min(1)
    .max(MAX_IMPORT)
    .transform((slugs) => [...new Set(slugs)]),
});

// Where all of the member's projects come from.
export const projectsSourceBodySchema = z.object({ source: projectsSourceSchema });

// The connector a project uses in one role, as the dashboard shows it.
export const projectConnectionViewSchema = z.object({
  connectorId: z.string(),
  connectorKey: z.string(),
  name: z.string(),
});

// Where a project's tickets are: the site of the tracker, the tracker's project and the label that
// narrows them. The site is the connector's URL; null when it has none.
export const ticketsConnectionViewSchema = projectConnectionViewSchema.extend({
  tracker: ticketTrackerSchema.nullable(),
  siteUrl: z.string().nullable(),
  // The page of a ticket of the project on its site, with the slots of its key, as the tracker
  // answers it: the dashboard links a ticket's key there. null while the site is not known.
  ticketUrlTemplate: ticketUrlTemplateSchema.nullable(),
  // null: none, and its tickets are not read.
  projectKey: z.string().nullable(),
  label: z.string().nullable(),
});

// Where a project's ADRs and domain model are: the URL of the index of its ADRs, whose child
// pages they are, and of its domain model page; each null when it names none.
export const documentationConnectionViewSchema = projectConnectionViewSchema.extend({
  adrLocation: z.string().nullable(),
  domainLocation: z.string().nullable(),
});

const projectConnectionsViewSchema = z.object({
  tickets: ticketsConnectionViewSchema.nullable(),
  documentation: documentationConnectionViewSchema.nullable(),
  logs: projectConnectionViewSchema.nullable(),
});

// Where the triage of a project is now: waiting for its Runner, or at work.
export const activeTriageStatusSchema = z.enum(['queued', 'running']);

// The triage of a project queued or running now: its session, who started it, whether it is at work,
// and since when (its start, or its queueing while it waits).
export const activeTriageViewSchema = z.object({
  runId: z.string(),
  trigger: runTriggerSchema,
  status: activeTriageStatusSchema,
  since: z.string(),
});

// A project's triage as the member asking sees it: their schedule (D39) — off (everyHours null), or
// every N hours, with its next run —, the project's last triage, whoever ran it, and the one queued
// or running now, by hand or on a schedule (one at a time).
const triageViewSchema = z.object({
  everyHours: z.number().nullable(),
  // How far back their triage reads, at most, on or off: DEFAULT_TRIAGE_WINDOW_HOURS with no
  // schedule.
  maxWindowHours: triageWindowHoursSchema,
  nextRunAt: z.string().nullable(),
  lastRunAt: z.string().nullable(),
  active: activeTriageViewSchema.nullable(),
});

export const projectViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  // Its clone in the member's folder; null for a member whose projects come from their code host.
  path: z.string().nullable(),
  remoteUrl: z.string().nullable(),
  codeHostRepo: z.string().nullable(),
  // The branch its work starts from: the one its member chose, else the one detected (D120).
  baseBranch: z.string().nullable(),
  // The default branch of its git remote as the last scan read it, or its code host's main branch as
  // the last import read it.
  detectedBaseBranch: z.string().nullable(),
  // The one its member chose, which a scan and an import never overwrite; null to follow the one
  // detected.
  chosenBaseBranch: z.string().nullable(),
  enabled: z.boolean(),
  present: z.boolean(),
  connectors: projectConnectionsViewSchema,
  triage: triageViewSchema,
  // New comments on its pull requests start a review; an answer on its tracker resumes a ticket.
  followComments: z.boolean(),
  openTickets: z.number(),
  openHumanActions: z.number(),
});

export const scanResultSchema = z.object({
  root: z.string(),
  found: z.number(),
  added: z.number(),
  missing: z.number(),
  // The repositories found and not listed: on no code host, or another clone of a repository
  // the member has already (D48).
  skipped: z.number(),
});

// What the last listing of a member's folder came to: what it found, or why their Runner
// could not list it; neither before the first one.
export const scanFindingSchema = z.object({
  result: scanResultSchema.nullable(),
  failure: z.string().nullable(),
});

// Settings › Projects, the last listing of the member's folder: whether the API awaits their Runner's
// answer to it, by its own clock, when the last answer arrived — the page reads again what it saved
// once that changes — and what it came to.
export const scanViewSchema = scanFindingSchema.extend({
  answer: runnerAnswerSchema,
  answeredAt: z.string().nullable(),
});

// A repository of the code host as the import dialog lists it: projectId when it is the
// member's project already.
export const importableRepositoryViewSchema = z.object({
  slug: z.string(),
  name: z.string(),
  mainBranch: z.string().nullable(),
  updatedOn: z.string().nullable(),
  projectId: z.string().nullable(),
});

// A page of the repositories to import; nextCursor reads the next one, null on the last. The
// code host it was read on, and those the member may choose from: the ones they have a credential
// on.
export const importablePageSchema = z.object({
  codeHost: z.string(),
  codeHosts: z.array(codeHostChoiceSchema),
  repositories: z.array(importableRepositoryViewSchema),
  nextCursor: z.string().nullable(),
});

// What an import did: the repositories read from the code host, and how many were not the member's
// projects yet.
export const importResultSchema = z.object({
  imported: z.number(),
  added: z.number(),
});

// A branch of a project's repository, as the base branch (D120) and a ticket's existing branch at
// Start (D136) are chosen from them, with the open pull request it is the source of: null for none.
export const branchViewSchema = z.object({
  name: z.string(),
  committedOn: z.string().nullable(),
  pullRequestId: z.number().nullable(),
});

// A page of the branches of a project's repository a search found, the most recently committed
// first; nextCursor reads the next page, null on the last.
export const branchesViewSchema = z.object({
  branches: z.array(branchViewSchema),
  nextCursor: z.string().nullable(),
});

// The list GET /api/projects answers.
export const projectViewsSchema = z.array(projectViewSchema);
