import type { ActorDefinition } from '../actors.interface';

// A resolver: one per ticket a member works at once (D58), each implementing a ticket started from the
// Builder in its worktrees, pushing its branch, then following its pull request.
export const RESOLVER_ACTOR: ActorDefinition<'resolver'> = {
  type: 'resolver',
  profile: {
    name: 'Resolver',
    description:
      'Implements a ticket started from the Builder on a fix/ or feat/ branch and pushes it; then follows the review comments of its pull request.',
    instances: 1,
    timeoutMinutes: 60,
    // It runs the repository's own checks, whatever they are: its commands are confined instead.
    policy: {
      files: 'edit_worktrees',
      shell: 'confined',
      git: { access: 'own_branches' },
    },
  },
  worksOn: 'project',
  slots: 'per_instance',
  roleAccess: { tickets: 'write', documentation: 'read' },
  // It works on tickets.
  requiredRoles: ['tickets'],
  readsCodeHost: true,
  workflowTools: [
    'get_state',
    'claim_ticket',
    'update_ticket',
    'add_human_action',
    'ask_questions',
    'list_pull_requests',
    'get_pull_request',
    'list_pull_request_comments',
    'list_ci_jobs',
    'read_ci_log',
  ],
  // It alone works on its tickets' repositories, through the Runner's tools.
  runnerAccess: 'every_tool',
  sessionTarget: 'project_tickets',
  builderStep: 'resolve',
  prompt: 'resolver',
};
