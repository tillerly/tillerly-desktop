import type { ActorDefinition } from '../actors.interface';

// The triage: one session per project on its schedule, or by hand (Run triage), reading the project's
// logs and filing a bug on its tracker for each new error, once it claimed the error's signature
// (D107); it reports each one it filed, so that a human grooms it.
export const TRIAGE_ACTOR: ActorDefinition<'triage'> = {
  type: 'triage',
  profile: {
    name: 'Triage',
    description:
      'Reads the errors of a project in its logs and files a bug on its ticket tracker for each new one, with the root cause and a proposed fix.',
    instances: 1,
    timeoutMinutes: 30,
    policy: { files: 'read', shell: 'none', git: { access: 'none' } },
  },
  worksOn: 'project',
  slots: 'one',
  roleAccess: { logs: 'read', tickets: 'write' },
  // It reads logs and files tickets.
  requiredRoles: ['logs', 'tickets'],
  readsCodeHost: false,
  workflowTools: ['claim_error_signature', 'report_created_ticket'],
  runnerAccess: 'none',
  sessionTarget: 'project_errors',
  builderStep: 'none',
  prompt: 'triage',
};
