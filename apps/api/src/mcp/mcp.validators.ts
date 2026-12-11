import { z } from 'zod';
import { ticketKeySchema } from '@tillerly/runner/protocol/connectors/connectors.validators';
import { CI_LOG_TAIL_DEFAULT_BYTES, CI_LOG_TAIL_MAX_BYTES } from '../connectors/ci/ci.constants';
import {
  adrDraftBodySchema,
  domainTermBodySchema,
  ticketDraftBodySchema,
} from '../plans/drafts/drafts.validators';
import {
  planQuestionInputsSchema,
  planTextSchema,
  prioritySchema,
  updatePlanBodySchema,
} from '../plans/plans.validators';
import { errorSignatureSchema } from '../error-signatures/error-signatures.validators';
import { publishItemSchema } from '../plans/publishing/publishing.validators';
import {
  lastCommentSeenSchema,
  pullRequestIdSchema,
  ticketNotesSchema,
  writtenTicketStatusSchema,
} from '../work/work.validators';

// The arguments of the workflow tools, as each tool declares them to the agent. A tool argument is
// untrusted input, parsed like an HTTP body — by the schemas of the bodies the dashboard sends, each
// bound stated once; a tool narrows them only where an agent may do less than the human.

// The fields of a ticket draft as the dashboard sends them.
const ticketDraft = ticketDraftBodySchema.shape;

// An error's signature as the triage claims it (D107): the error tracker's issue, else the error's type
// and the frame of its stack trace.
const claimedSignature = errorSignatureSchema.describe(
  "The error's signature: { issueId } when the error tracker has an issue for it, else { errorType, file, function } of the top frame of its stack trace in this repository",
);

export const claimErrorSignatureShape = {
  signature: claimedSignature,
  supersedes: ticketKeySchema
    .optional()
    .describe(
      'The key of the closed bug this error came back after, as the refused claim named it: the new bug replaces it',
    ),
};

export const reportCreatedTicketShape = {
  ticketKey: ticketKeySchema,
  title: z.string().min(1).max(300),
  signature: claimedSignature.describe('The signature you claimed before creating it'),
};

export const claimTicketShape = { ticketKey: ticketKeySchema };

// What a resolver changes of the ticket it holds (ticketPatchSchema): never its branch nor its pull
// request (D136); the last comment seen is the cursor list_pull_request_comments gave.
export const updateTicketShape = {
  ticketKey: ticketKeySchema,
  status: writtenTicketStatusSchema.optional(),
  lastCommentSeen: z
    .union([z.string(), z.number()])
    .transform(String)
    .pipe(lastCommentSeenSchema)
    .optional(),
  notes: ticketNotesSchema.optional(),
};

export const addHumanActionShape = {
  ticketKey: ticketKeySchema.optional(),
  pullRequestId: pullRequestIdSchema.optional(),
  // The review of a pull request is one item with a reply ready to paste.
  message: z.string().min(1).max(4000),
};

// A resolver's session that cannot go on asks its member (D159): the ticket, what it tried and
// why it stopped, and the planner's shape of a question.
export const askResolverQuestionsShape = {
  ticketKey: ticketKeySchema,
  tried: z.string().trim().min(1).max(4000),
  questions: planQuestionInputsSchema,
};

export const getPullRequestShape = { pullRequestId: pullRequestIdSchema };

// The link of a red build, as the Fix the build session was told the failed builds: list_ci_jobs
// reads its failed jobs (D163). Only a Buildkite build is read here; a GitHub or GitLab build is read
// through its CI's MCP tools.
export const listCiJobsShape = {
  build: z.string().url().describe("The red build's link, as the failed builds listed it"),
};

// One failed job's log of a red build: the build's link, the job id list_ci_jobs gave, and how many
// bytes of the end to read — the tail, where a failure usually is, bounded so one call cannot fill the
// session's budget (D163).
export const readCiLogShape = {
  build: z.string().url().describe("The build's link the job belongs to"),
  jobId: z.string().min(1).describe('The id of a failed job, as list_ci_jobs gave it'),
  bytes: z
    .number()
    .int()
    .min(1)
    .max(CI_LOG_TAIL_MAX_BYTES)
    .optional()
    .describe(
      `Bytes of the end of the log to read; the last ${CI_LOG_TAIL_DEFAULT_BYTES} by default`,
    ),
};

// The cursor of the newest comment the resolver evaluated, as list_pull_request_comments gave it;
// afterId is what its prompts named it before, a bare id, still read.
const commentCursorSchema = z
  .union([z.string().max(200), z.number()])
  .optional()
  .transform((cursor) => (cursor === undefined ? null : String(cursor)));

export const listPullRequestCommentsShape = {
  pullRequestId: pullRequestIdSchema,
  after: commentCursorSchema,
  afterId: commentCursorSchema,
};

// What the planner changes of its plan (updatePlanBodySchema): its title and summary — never clearing
// it —, and the repositories it adds by name.
export const updatePlanShape = {
  title: updatePlanBodySchema.shape.title,
  summary: planTextSchema.optional(),
  addRepositories: z
    .array(z.string().min(1))
    .min(1)
    .optional()
    .describe(
      'Repositories to add to the plan, by name (or by slug, owner/repository, when two have one name), when the human asks for them or agrees: their folders are readable from your next turn, which starts by itself once this one ends',
    ),
};

// A ticket draft as the dashboard edits it (ticketDraftBodySchema), its repository named; what is left
// out of an update stays as it is: no default.
export const saveTicketDraftShape = {
  id: z.string().optional(),
  repository: z.string().describe('The name of one of the repositories of the plan'),
  type: ticketDraft.type,
  title: ticketDraft.title.describe('Imperative, lowercase, about 50 characters'),
  impactedService: ticketDraft.impactedService.describe(
    'The main module, lambda or service the change touches',
  ),
  storyPoints: ticketDraft.storyPoints,
  priority: prioritySchema.optional(),
  description: ticketDraft.description.describe(
    'Markdown: Context, Changes, Validation, Constraints / Notes, Tests',
  ),
  blockedBy: z
    .array(z.string())
    .optional()
    .describe('The ids of the ticket drafts this one waits for'),
  position: ticketDraft.position,
};

export const draftIdShape = { id: z.string() };

export const askQuestionsShape = { questions: planQuestionInputsSchema };

export const saveAdrDraftShape = { id: z.string().optional(), ...adrDraftBodySchema.shape };

export const saveDomainTermShape = { id: z.string().optional(), ...domainTermBodySchema.shape };

export const recordPublishedShape = {
  item: publishItemSchema,
  id: z.string().optional().describe('The id of the draft; not needed for the epic'),
  key: z.string().optional(),
  url: z.string().optional(),
  pageId: z.string().optional(),
};

export const recordPublishErrorShape = {
  item: publishItemSchema,
  id: z.string().optional(),
  message: z.string().min(1).max(2000),
};
