import type { ActorDefinition } from '../actors.interface';

// The planner: one turn of a plan's conversation at a time, reading the documentation and the code of
// the plan's repositories, and drafting its tickets, ADRs and domain terms. It never writes outside
// the plan.
export const PLANNER_ACTOR: ActorDefinition<'planner'> = {
  type: 'planner',
  profile: {
    name: 'Planner',
    description:
      'Grills a plan with you against the documentation and the code of the repositories you pick, and drafts its tickets, ADRs and domain terms.',
    instances: 1,
    timeoutMinutes: 30,
    // Git's history by the read commands the API names (D137); the Runner's sandbox writes
    // nothing and reaches no host whatever this list says (D88), its deny rules a deterrent.
    policy: {
      files: 'read',
      shell: 'none',
      git: { access: 'history', commands: ['log', 'show', 'grep', 'ls-files'] },
    },
  },
  worksOn: 'plan',
  slots: 'one',
  roleAccess: { documentation: 'read', tickets: 'read' },
  requiredRoles: [],
  readsCodeHost: false,
  workflowTools: [
    'get_plan',
    'update_plan',
    'save_ticket_draft',
    'delete_ticket_draft',
    'save_adr_draft',
    'delete_adr_draft',
    'save_domain_term',
    'delete_domain_term',
    'ask_questions',
  ],
  runnerAccess: 'none',
  sessionTarget: 'plan_turn',
  builderStep: 'plan',
  prompt: 'planner',
};
