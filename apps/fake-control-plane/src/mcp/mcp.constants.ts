import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { WORKFLOW_SERVER } from '@tillerly/runner/protocol/runs/runs.constants';
import { ACME_REPOSITORIES, ACME_TICKETS } from '../world/world.constants';
import type { WorkflowTool } from './mcp.interface';
import {
  addHumanActionInputSchema,
  askQuestionsInputSchema,
  askResolverQuestionsInputSchema,
  claimErrorSignatureInputSchema,
  claimTicketInputSchema,
  draftIdInputSchema,
  getPullRequestInputSchema,
  listCiJobsInputSchema,
  listPullRequestCommentsInputSchema,
  noArgumentsSchema,
  readCiLogInputSchema,
  recordPublishErrorInputSchema,
  recordPublishedInputSchema,
  reportCreatedTicketInputSchema,
  saveAdrDraftInputSchema,
  saveDomainTermInputSchema,
  saveTicketDraftInputSchema,
  updatePlanInputSchema,
  updateTicketInputSchema,
} from './mcp.validators';

// How the workflow MCP server names itself to a session, and the protocol's version it answers when
// the client names none.
export const WORKFLOW_SERVER_INFO = { name: WORKFLOW_SERVER, version: 'fake' } as const;
export const MCP_PROTOCOL_VERSION = '2025-06-18';

// The JSON-RPC errors the relay answers: a method it does not have, a tool it does not have, a run
// token it does not know, a method of HTTP it does not take.
export const JSON_RPC = {
  methodNotFound: { code: -32601, message: 'Method not found' },
  invalidParams: -32602,
  refused: -32000,
} as const;
export const UNKNOWN_RUN_TOKEN = 'Unknown or expired run token';
export const METHOD_NOT_ALLOWED = 'Method not allowed';

// The example's words the tools answer with.
const PULL_REQUEST = { id: 42, title: 'Offer invoices at checkout', state: 'OPEN' } as const;
const REPOSITORIES = ['storefront', 'ledger'] as const;
const SAVED = { saved: true } as const;
const DELETED = { deleted: true } as const;
const RECORDED = { recorded: true } as const;
const ASKED = { asked: true } as const;

// The tools of the workflow server (D172), each answered with an example: the arguments parsed by the
// API's own shapes (mcp.validators), the answer the fake's, never a rule of the domain.
const CLAIM_ERROR_SIGNATURE: WorkflowTool = {
  name: 'claim_error_signature',
  description: 'Claim an error before you create its bug.',
  input: claimErrorSignatureInputSchema,
  answer: { claimed: true },
};
const REPORT_CREATED_TICKET: WorkflowTool = {
  name: 'report_created_ticket',
  description: 'Report a bug ticket you just created on the tracker.',
  input: reportCreatedTicketInputSchema,
  answer: RECORDED,
};
const GET_STATE: WorkflowTool = {
  name: 'get_state',
  description:
    'Your open tickets, the items waiting for a human, and the other resolvers’ tickets.',
  input: noArgumentsSchema,
  answer: {
    repository: REPOSITORIES[0],
    codeHostRepo: ACME_REPOSITORIES.storefront,
    resolver: { number: 1, count: 1 },
    tickets: [{ key: ACME_TICKETS.checkout, status: 'in_progress' }],
    recentlyClosedTickets: [],
    waitingForHuman: [],
    answers: [],
    otherResolversTickets: [],
  },
};
const CLAIM_TICKET: WorkflowTool = {
  name: 'claim_ticket',
  description: 'Take a ticket of the tracker before working on it.',
  input: claimTicketInputSchema,
  answer: { claimed: true, ticket: { key: ACME_TICKETS.checkout, branch: 'acme-101-invoices' } },
};
const UPDATE_TICKET: WorkflowTool = {
  name: 'update_ticket',
  description: 'Change the status or the notes of a ticket you hold.',
  input: updateTicketInputSchema,
  answer: SAVED,
};
const ADD_HUMAN_ACTION: WorkflowTool = {
  name: 'add_human_action',
  description: 'Ask a human for something you cannot do.',
  input: addHumanActionInputSchema,
  answer: RECORDED,
};
const ASK_RESOLVER_QUESTIONS: WorkflowTool = {
  name: 'ask_questions',
  description: 'Ask the human questions about a ticket you hold, and stop until they answer.',
  input: askResolverQuestionsInputSchema,
  answer: ASKED,
};
const LIST_PULL_REQUESTS: WorkflowTool = {
  name: 'list_pull_requests',
  description: 'The pull requests of your tickets.',
  input: noArgumentsSchema,
  answer: { pullRequests: [PULL_REQUEST] },
};
const GET_PULL_REQUEST: WorkflowTool = {
  name: 'get_pull_request',
  description: 'A pull request of your tickets.',
  input: getPullRequestInputSchema,
  answer: PULL_REQUEST,
};
const LIST_PULL_REQUEST_COMMENTS: WorkflowTool = {
  name: 'list_pull_request_comments',
  description: 'The comments of a pull request after a cursor.',
  input: listPullRequestCommentsInputSchema,
  answer: { comments: [], cursor: null },
};
const LIST_CI_JOBS: WorkflowTool = {
  name: 'list_ci_jobs',
  description: 'The failed jobs of a red build.',
  input: listCiJobsInputSchema,
  answer: { jobs: [{ id: 'job-1', name: 'test', state: 'failed' }] },
};
const READ_CI_LOG: WorkflowTool = {
  name: 'read_ci_log',
  description: 'The end of a failed job’s log.',
  input: readCiLogInputSchema,
  answer: { log: 'Expected 200, received 500', truncated: false },
};
const GET_PLAN: WorkflowTool = {
  name: 'get_plan',
  description: 'The plan and every draft with its id.',
  input: noArgumentsSchema,
  answer: { title: 'Pay by invoice at checkout', repositories: REPOSITORIES, tickets: [] },
};
const UPDATE_PLAN: WorkflowTool = {
  name: 'update_plan',
  description: 'Set the title or the summary of the plan, or add repositories.',
  input: updatePlanInputSchema,
  answer: { saved: true, repositories: REPOSITORIES },
};
const SAVE_TICKET_DRAFT: WorkflowTool = {
  name: 'save_ticket_draft',
  description: 'Create or update a ticket draft.',
  input: saveTicketDraftInputSchema,
  answer: { id: 'plan-ticket-draft' },
};
const DELETE_TICKET_DRAFT: WorkflowTool = {
  name: 'delete_ticket_draft',
  description: 'Delete a ticket draft.',
  input: draftIdInputSchema,
  answer: DELETED,
};
const SAVE_ADR_DRAFT: WorkflowTool = {
  name: 'save_adr_draft',
  description: 'Create or update an ADR draft.',
  input: saveAdrDraftInputSchema,
  answer: { id: 'plan-adr-draft' },
};
const DELETE_ADR_DRAFT: WorkflowTool = {
  name: 'delete_adr_draft',
  description: 'Delete an ADR draft.',
  input: draftIdInputSchema,
  answer: DELETED,
};
const SAVE_DOMAIN_TERM: WorkflowTool = {
  name: 'save_domain_term',
  description: 'Create or update a domain term draft.',
  input: saveDomainTermInputSchema,
  answer: { id: 'plan-term-draft' },
};
const DELETE_DOMAIN_TERM: WorkflowTool = {
  name: 'delete_domain_term',
  description: 'Delete a domain term draft.',
  input: draftIdInputSchema,
  answer: DELETED,
};
const ASK_QUESTIONS: WorkflowTool = {
  name: 'ask_questions',
  description: 'Ask the human questions and stop until they answer.',
  input: askQuestionsInputSchema,
  answer: ASKED,
};
const GET_PLAN_FOR_PUBLISH: WorkflowTool = {
  name: 'get_plan_for_publish',
  description: 'The plan as the publisher publishes it.',
  input: noArgumentsSchema,
  answer: { epic: null, tickets: [], adrs: [], domainTerms: [] },
};
const RECORD_PUBLISHED: WorkflowTool = {
  name: 'record_published',
  description: 'Record an item published on the tracker or the wiki.',
  input: recordPublishedInputSchema,
  answer: RECORDED,
};
const RECORD_PUBLISH_ERROR: WorkflowTool = {
  name: 'record_publish_error',
  description: 'Record an item that could not be published.',
  input: recordPublishErrorInputSchema,
  answer: RECORDED,
};

// The tools of each actor's server, as the API registers them (mcp/tools/<actor>.tools.ts): a tool a
// role does not need is not on its server; the resolver's ask_questions names its ticket besides.
export const TOOLS_OF: Record<ActorType, readonly WorkflowTool[]> = {
  triage: [CLAIM_ERROR_SIGNATURE, REPORT_CREATED_TICKET],
  resolver: [
    GET_STATE,
    CLAIM_TICKET,
    UPDATE_TICKET,
    ADD_HUMAN_ACTION,
    ASK_RESOLVER_QUESTIONS,
    LIST_PULL_REQUESTS,
    GET_PULL_REQUEST,
    LIST_PULL_REQUEST_COMMENTS,
    LIST_CI_JOBS,
    READ_CI_LOG,
  ],
  planner: [
    GET_PLAN,
    UPDATE_PLAN,
    SAVE_TICKET_DRAFT,
    DELETE_TICKET_DRAFT,
    SAVE_ADR_DRAFT,
    DELETE_ADR_DRAFT,
    SAVE_DOMAIN_TERM,
    ASK_QUESTIONS,
    DELETE_DOMAIN_TERM,
  ],
  publisher: [GET_PLAN_FOR_PUBLISH, RECORD_PUBLISHED, RECORD_PUBLISH_ERROR],
};
