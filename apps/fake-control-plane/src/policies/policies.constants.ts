import { ACME_IDS } from '../world/world.constants';
import type { ExampleAgent } from './policies.interface';

// The refusals of a rule and a command secret, as the API names them.
export const POLICY_RULE_NOT_FOUND = 'POLICY_RULE_NOT_FOUND';
export const COMMAND_SECRET_NOT_FOUND = 'COMMAND_SECRET_NOT_FOUND';

// The example person's Policy in Acme (D153): a command their resolver runs outside the sandbox, and a
// command secret their resolver's sessions are given.
export const EXAMPLE_RULE = {
  id: 'rule-acme-1',
  command: 'npm run test',
  hoursAgo: 48,
} as const;

export const EXAMPLE_COMMAND_SECRET = {
  id: 'command-secret-acme-1',
  variable: 'NPM_TOKEN',
  command: 'op read op://acme/npm/token',
  hoursAgo: 72,
} as const;

// What the example's resolver was refused lately that a rule can allow (D155).
export const EXAMPLE_REFUSAL = {
  runId: ACME_IDS.resolverFailed,
  host: 'registry.acme.example.com',
  port: 443,
  runs: 2,
  hoursAgo: 5,
} as const;

// How far back the refusals are read.
export const REFUSALS_SINCE_DAYS = 7;

// What the code gives each agent of the example before any rule: whether it runs commands,
// the workflow's tools it calls, and its access to its projects' Tickets.
export const EXAMPLE_AGENTS: readonly ExampleAgent[] = [
  {
    agent: 'triage',
    runsCommands: false,
    workflowTools: ['claim_error_signature', 'report_created_ticket'],
    tickets: 'write',
  },
  {
    agent: 'resolver',
    runsCommands: true,
    workflowTools: ['get_state', 'claim_ticket', 'update_ticket', 'add_human_action'],
    tickets: 'write',
  },
  {
    agent: 'planner',
    runsCommands: false,
    workflowTools: ['get_plan', 'update_plan', 'save_ticket_draft', 'ask_questions'],
    tickets: 'read',
  },
  {
    agent: 'publisher',
    runsCommands: false,
    workflowTools: ['get_plan_for_publish', 'record_published', 'record_publish_error'],
    tickets: 'write',
  },
];
