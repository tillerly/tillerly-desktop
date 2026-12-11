import type { ActorDefinition } from '../actors.interface';

// The publisher: one session per publication of a plan, writing its drafts where they belong — the
// epic and the tickets on the tracker, the ADRs and the domain terms in the documentation.
export const PUBLISHER_ACTOR: ActorDefinition<'publisher'> = {
  type: 'publisher',
  profile: {
    name: 'Publisher',
    description:
      'Publishes the drafts of a plan: the epic and the tickets with their blocking links on the ticket tracker, the ADRs and the domain terms in the documentation.',
    instances: 1,
    timeoutMinutes: 30,
    policy: { files: 'read', shell: 'none', git: { access: 'none' } },
  },
  worksOn: 'plan',
  slots: 'one',
  roleAccess: { documentation: 'write', tickets: 'write' },
  requiredRoles: [],
  readsCodeHost: false,
  workflowTools: ['get_plan_for_publish', 'record_published', 'record_publish_error'],
  runnerAccess: 'none',
  sessionTarget: 'plan_publication',
  builderStep: 'publish',
  prompt: 'publisher',
};
