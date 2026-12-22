import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { ACTOR_DEFINITIONS, EVERY_ACTOR_DEFINED } from '../../src/actors/actor-definitions';
import {
  ACTOR_NAMES,
  ACTOR_ORDER,
  ACTOR_PROFILES,
  ACTOR_PROMPTS,
  ACTOR_SANDBOXED,
  ACTOR_SLOTS,
  BUILDER_STEP_OF,
  CODE_HOST_ACTORS,
  PROJECT_ACTOR_TYPES,
  REQUIRED_ROLES,
  ROLE_ACCESS,
  RUNNER_ACCESS,
  SESSION_TARGET_OF,
  WORKFLOW_TOOLS,
} from '../../src/actors/actor-definitions.constants';
import { MULTI_INSTANCE_ACTOR } from '../../src/actors/actors.constants';
import { actorTypeSchema, projectActorTypeSchema } from '../../src/actors/actors.validators';
import { loadApiPaths } from '../../src/config/api-paths';
import { RUNNER_GRANTS } from '../../src/runs/planning/planning.constants';
import { SLOTS_OF } from '../../src/runs/queue/queue.constants';
import { RUNNER_SERVER, RUNNER_TOOLS } from '@tillerly/runner/protocol/runs/runs.constants';

// The tables every reader of an actor reads, pinned as they were before each actor had a definition
// of its own (actors/definitions): what they are derived from may change, never what they say.
describe('The tables of the actors', () => {
  test('Given the actors, when the dashboard orders them, then it is planner, publisher, triage, resolver', () => {
    expect(ACTOR_ORDER).toStrictEqual(['planner', 'publisher', 'triage', 'resolver']);
  });

  test('Given the actors, when the projects schedule some, then they are the triage and the resolver', () => {
    expect(PROJECT_ACTOR_TYPES).toStrictEqual(['triage', 'resolver']);
  });

  test('Given each actor, when its slots are named, then its name is its own', () => {
    expect(ACTOR_NAMES).toStrictEqual({
      triage: 'Triage',
      resolver: 'Resolver',
      planner: 'Planner',
      publisher: 'Publisher',
    });
  });

  test('Given the literal the dashboard reads, when the definitions are read, then it is the one actor they make run per instance (D177)', () => {
    expect(
      ACTOR_DEFINITIONS.filter(({ slots }) => slots === 'per_instance').map(({ type }) => type),
    ).toStrictEqual([MULTI_INSTANCE_ACTOR]);
  });

  test('Given each actor, when its access to the roles of a project is read, then it is unchanged', () => {
    expect(ROLE_ACCESS).toStrictEqual({
      triage: { logs: 'read', tickets: 'write' },
      resolver: { tickets: 'write', documentation: 'read' },
      planner: { documentation: 'read', tickets: 'read' },
      publisher: { documentation: 'write', tickets: 'write' },
    });
  });

  test('Given each actor, when the roles its session needs are read, then they are unchanged', () => {
    expect(REQUIRED_ROLES).toStrictEqual({
      triage: ['logs', 'tickets'],
      resolver: ['tickets'],
      planner: [],
      publisher: [],
    });
  });

  test('Given each actor, when its sessions’ sandbox is asked, then the resolver and the planner run in one, the triage and the publisher, which run no command, in none', () => {
    expect(ACTOR_SANDBOXED).toStrictEqual({
      planner: true,
      publisher: false,
      triage: false,
      resolver: true,
    });
  });

  test('Given the actors, when the ones reading the code host are asked, then it is the resolver', () => {
    expect(CODE_HOST_ACTORS).toStrictEqual(['resolver']);
  });

  test('Given each actor, when its workflow tools are read, then they are unchanged, in order', () => {
    expect(WORKFLOW_TOOLS).toStrictEqual({
      triage: ['claim_error_signature', 'report_created_ticket'],
      resolver: [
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
      planner: [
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
      publisher: ['get_plan_for_publish', 'record_published', 'record_publish_error'],
    });
  });

  test('Given each actor, when its profile is read, then it is unchanged', () => {
    expect(ACTOR_PROFILES).toStrictEqual({
      triage: {
        name: 'Triage',
        description:
          'Reads the errors of a project in its logs and files a bug on its ticket tracker for each new one, with the root cause and a proposed fix.',
        instances: 1,
        timeoutMinutes: 30,
        policy: { files: 'read', shell: 'none', git: { access: 'none' } },
      },
      resolver: {
        name: 'Resolver',
        description:
          'Implements a ticket started from the Builder on a fix/ or feat/ branch and pushes it; then follows the review comments of its pull request.',
        instances: 1,
        timeoutMinutes: 60,
        policy: {
          files: 'edit_worktrees',
          shell: 'confined',
          git: { access: 'own_branches' },
        },
      },
      planner: {
        name: 'Planner',
        description:
          'Grills a plan with you against the documentation and the code of the repositories you pick, and drafts its tickets, ADRs and domain terms.',
        instances: 1,
        timeoutMinutes: 30,
        policy: {
          files: 'read',
          shell: 'none',
          git: { access: 'history', commands: ['log', 'show', 'grep', 'ls-files'] },
        },
      },
      publisher: {
        name: 'Publisher',
        description:
          'Publishes the drafts of a plan: the epic and the tickets with their blocking links on the ticket tracker, the ADRs and the domain terms in the documentation.',
        instances: 1,
        timeoutMinutes: 30,
        policy: { files: 'read', shell: 'none', git: { access: 'none' } },
      },
    });
  });

  test("Given each actor, when it is granted the Runner's tools, then the resolver is all of them and every other ask_permission alone (D154)", () => {
    const askOnly = [{ server: RUNNER_SERVER, tools: [RUNNER_TOOLS.ask] }];

    expect(RUNNER_GRANTS).toStrictEqual({
      triage: askOnly,
      resolver: [{ server: RUNNER_SERVER, tools: Object.values(RUNNER_TOOLS) }],
      planner: askOnly,
      publisher: askOnly,
    });
  });

  test('Given the actors of a project, when their slots are counted, then the triage fills one and the resolver one per instance', () => {
    expect(Object.keys(SLOTS_OF).sort()).toStrictEqual(['resolver', 'triage']);
    expect([1, 3, 5].map((instances) => SLOTS_OF.triage(instances))).toStrictEqual([[1], [1], [1]]);
    expect([1, 3, 5].map((instances) => SLOTS_OF.resolver(instances))).toStrictEqual([
      [1],
      [1, 2, 3],
      [1, 2, 3, 4, 5],
    ]);
  });
});

// The list the tables are derived from: one definition per actor of the enum, each once, and what
// each names for the modules that act on it.
describe('The definitions of the actors', () => {
  test('Given the list, when its actors are read, then it is every actor of the enum, each once', () => {
    expect(EVERY_ACTOR_DEFINED).toBe(true);
    const types = ACTOR_DEFINITIONS.map(({ type }) => type);
    expect(new Set(types).size).toBe(types.length);
    expect([...types].sort()).toStrictEqual([...actorTypeSchema.options].sort());
    expect([...PROJECT_ACTOR_TYPES].sort()).toStrictEqual(
      [...projectActorTypeSchema.options].sort(),
    );
  });

  test('Given the list, when the actors of several slots are read, then the resolver alone is one', () => {
    expect(ACTOR_SLOTS).toStrictEqual({
      triage: 'one',
      resolver: 'per_instance',
      planner: 'one',
      publisher: 'one',
    });
  });

  test('Given each actor, when what it names for runs, the Builder and its prompt is read, then each is its own', () => {
    expect(SESSION_TARGET_OF).toStrictEqual({
      triage: 'project_errors',
      resolver: 'project_tickets',
      planner: 'plan_turn',
      publisher: 'plan_publication',
    });
    expect(BUILDER_STEP_OF).toStrictEqual({
      triage: 'none',
      resolver: 'resolve',
      planner: 'plan',
      publisher: 'publish',
    });
    expect(RUNNER_ACCESS).toStrictEqual({
      triage: 'none',
      resolver: 'every_tool',
      planner: 'none',
      publisher: 'none',
    });
    expect(ACTOR_PROMPTS).toStrictEqual({
      triage: 'triage',
      resolver: 'resolver',
      planner: 'planner',
      publisher: 'publisher',
    });
  });

  test('Given each actor, when its prompt is looked for, then its folder in apps/api/prompts holds its core and its instructions', () => {
    for (const prompt of Object.values(ACTOR_PROMPTS)) {
      expect(existsSync(join(loadApiPaths().promptsDir, prompt, 'core.md'))).toBe(true);
      expect(existsSync(join(loadApiPaths().promptsDir, prompt, 'instructions.md'))).toBe(true);
    }
  });
});
