import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { z } from 'zod';
import { RUN_TOKEN_HEADER } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import {
  commentSchema,
  pageSchema,
  pullRequestSchema,
  repositorySchema,
} from '../../src/providers/atlassian/code-host/bitbucket.validators';
import { buildkiteBuildJobsSchema } from '../../src/providers/buildkite/ci/buildkite.validators';
import { NOT_ALLOWED } from '../../src/mcp/mcp.constants';
import type { ToolArguments, ToolCall, ToolName } from './door-bodies';
import {
  idDoor,
  ofEachParty,
  ownDoor,
  ownDoorWithIds,
  proveDoors,
  type AnswerReader,
  type DoorRequest,
  type Party,
  type World,
} from './door-proofs';
import { humanActionOf, planOf, planRowsOf, projectOf, ticketOf, type PlanRows } from './rows';
import { vendorCredentialsOf, type VendorKey } from './credentials';
import { heldRunOf, runnersOf, type HeldRun } from './runners';
import { type JsonValue, type Person } from './tenants';

// The workflow MCP server (D94): an agent's session reaches it through its member's Runner, with the
// token of its run, and every tool acts on what that run works on — a triage's or a resolver's
// project, a planner's or a publisher's plan, its member's (D48, D50) — in its organization. No tool
// takes an id of a tenant: what an agent names is a ticket's key, a pull request's number, an error's
// signature, a draft's id, a repository's name. Each tool is called by a run of the member's
// (`developer`) holding the teammate's and the stranger's names: a draft of theirs is refused as a
// draft of the plan that does not exist; a key or a signature of theirs is the member's
// organization's own key, claimed, tracked or reported there and never theirs; what the code host
// answers is read with the member's credential.

const PARTIES: readonly Party[] = ['developer', 'teammate', 'stranger'];

const unique = (prefix: string): string => `${prefix}-${randomUUID().slice(0, 8)}`;

const MCP_ACCEPT = 'application/json, text/event-stream';

// A tool's door, by its name.
type ToolDoor = `tool ${ToolName}`;

// The doors of the tools naming a draft of the run's plan by its id.
type DraftDoor =
  | 'tool save_ticket_draft'
  | 'tool delete_ticket_draft'
  | 'tool save_adr_draft'
  | 'tool delete_adr_draft'
  | 'tool save_domain_term'
  | 'tool delete_domain_term'
  | 'tool record_published'
  | 'tool record_publish_error';

// The doors of the tools that read the code host with the member's credential.
type CodeHostDoor = 'tool get_pull_request' | 'tool list_pull_request_comments';

// The doors of the tools of a triage that claim an error and report its bug.
type TriageDoor = 'tool claim_error_signature' | 'tool report_created_ticket';

// An error's signature, as the triage claims it.
type Signature = ToolArguments['claim_error_signature']['signature'];

// What Bitbucket answers, as its client reads it: a pull request, a page of them or of comments.
type BitbucketPullRequest = z.input<typeof pullRequestSchema>;

// A call of a tool as the Runner relays a session's (D94): its run's token in RUN_TOKEN_HEADER.
const toolCall = (runToken: string, call: ToolCall): DoorRequest<ToolDoor> => ({
  path: '/mcp',
  body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: call },
  headers: { accept: MCP_ACCEPT, [RUN_TOKEN_HEADER]: runToken },
});

// What a tool answers, in its JSON-RPC envelope (ToolResultUtils): its value as JSON text, or its
// refusal with its code; or the envelope's own error, before any tool.
const envelopeSchema = z.object({
  result: z
    .object({
      content: z.array(z.object({ text: z.string() })),
      isError: z.boolean().optional(),
      _meta: z.object({ code: z.string() }).optional(),
    })
    .optional(),
  error: z.object({ message: z.string() }).optional(),
});

// A tool's value, read back from its JSON text.
const toolValueSchema = z.json();

// A tool's refusal, whatever its kind: its answer carries its code, not the status the dashboard's
// would have.
const TOOL_REFUSED = 400;

const toolAnswer: AnswerReader = (answer) => {
  const { result, error } = envelopeSchema.parse(answer.body);
  if (result === undefined) {
    return { ...answer, body: { code: error?.message ?? '' } };
  }
  const text = result.content[0]?.text ?? '';
  const body: JsonValue =
    result.isError === true
      ? { code: result._meta?.code ?? '' }
      : toolValueSchema.parse(JSON.parse(text));
  return { ...answer, status: result.isError === true ? TOOL_REFUSED : answer.status, body };
};

const developerRunner = async (world: World) => (await runnersOf(world)).developer.caller;

// A tool called by the party's session, through their Runner: what it answered.
const callTool = async (world: World, party: Party, runToken: string, call: ToolCall) => {
  const { path, body, headers } = toolCall(runToken, call);
  const runner = (await runnersOf(world))[party];
  return toolAnswer(await runner.caller.call(`tool ${call.name}`, path, body, headers));
};

// A run of the party's their Runner holds — a triage's or a resolver's on a project of theirs, a
// planner's or a publisher's on a plan —, their Runner connected again: the API follows it, and its
// token opens the workflow MCP server.
const runOnProject = async (
  world: World,
  party: Party,
  actorType: 'triage' | 'resolver',
  projectId?: string,
): Promise<{ run: HeldRun; projectId: string }> => {
  const project = projectId ?? (await projectOf(world.app.db.prisma, world.tenants[party]));
  const run = await heldRunOf(world, party, { actorType, projectId: project });
  await (await runnersOf(world))[party].connect();
  return { run, projectId: project };
};

const runOnPlan = async (
  world: World,
  party: Party,
  actorType: 'planner' | 'publisher',
  plan: PlanRows,
): Promise<HeldRun> => {
  const run = await heldRunOf(world, party, { actorType, planId: plan.planId });
  await (await runnersOf(world))[party].connect();
  return run;
};

const codeHostRepoOf = async ({ app }: World, projectId: string): Promise<string> =>
  (
    await app.db.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { codeHostRepo: true },
    })
  ).codeHostRepo ?? '';

const nameOf = async ({ app }: World, projectId: string): Promise<string> =>
  (
    await app.db.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { name: true },
    })
  ).name;

// A ticket of the person's on their project, held by their resolver 1; tracking a pull request of
// its repository when given one.
const ticketHeld = async (
  { app }: World,
  person: Person,
  projectId: string,
  pullRequestId?: number,
): Promise<{ id: string; key: string }> => {
  const id = await ticketOf(app.db.prisma, person, projectId);
  return app.db.prisma.ticket.update({
    where: { id },
    data:
      pullRequestId === undefined
        ? {}
        : { status: 'pr_open', pullRequestId, branch: `fix/pull-request-${pullRequestId}` },
    select: { id: true, key: true },
  });
};

// After the caller's own call: what the vendor was asked since, with the member's credential only
// — the code host's by default, the CI's where the tool read a build's logs (D163).
const readWithOwnCredential = async (
  world: World,
  since: number,
  vendor: VendorKey = 'bitbucket',
): Promise<void> => {
  const own = await vendorCredentialsOf(world, vendor);
  const calls = world.app.vendors.calls.slice(since);
  expect(calls.length).toBeGreaterThan(0);
  for (const { headers } of calls) {
    expect(JSON.stringify(headers)).toContain(own.developer);
    expect(JSON.stringify(headers)).not.toContain(own.teammate);
    expect(JSON.stringify(headers)).not.toContain(own.stranger);
  }
};

// A code host's tool of a resolver of the member's, its credentials set and the fake code host
// answering (answer): the calls it makes from then on are the case's.
const codeHostCase = (door: CodeHostDoor, call: ToolCall, answer: (world: World) => void) =>
  ownDoorWithIds({
    door,
    caller: developerRunner,
    arrange: async (world) => {
      await vendorCredentialsOf(world, 'bitbucket');
      const { run } = await runOnProject(world, 'developer', 'resolver');
      answer(world);
      return {
        own: [],
        others: [],
        ids: { runToken: run.runToken, since: String(world.app.vendors.calls.length) },
      };
    },
    request: (_world, { runToken }) => toolCall(runToken, call),
    read: toolAnswer,
    after: (world, { since }) => readWithOwnCredential(world, Number(since)),
  });

// The plan of each party's, with its drafts (rows.ts).
const plansOf = (world: World, documentation = true): Promise<Record<Party, PlanRows>> =>
  ofEachParty((party) => planRowsOf(world.app.db.prisma, world.tenants[party], { documentation }));

type DraftOf = (plan: PlanRows) => string;

// A tool of a planner or a publisher of the member's naming a draft by its id: the teammate's and
// the stranger's are refused as a draft of the run's plan that does not exist. Its call is given the
// draft's id and the name of the plan's repository.
const draftCase = (
  actorType: 'planner' | 'publisher',
  door: DraftDoor,
  draftOf: DraftOf,
  callOf: (id: string, repository: string) => ToolCall,
) => {
  let runToken = '';
  let repository = '';
  return idDoor({
    door,
    caller: developerRunner,
    arrange: async (world) => {
      const plans = await plansOf(world, actorType === 'planner');
      runToken = (await runOnPlan(world, 'developer', actorType, plans.developer)).runToken;
      repository = await nameOf(world, plans.developer.projectId);
      return {
        own: { id: draftOf(plans.developer) },
        stranger: { id: draftOf(plans.stranger) },
        teammate: { id: draftOf(plans.teammate) },
      };
    },
    request: ({ id }) => toolCall(runToken, callOf(id, repository)),
    read: toolAnswer,
  });
};

// An error's issue the triage of the stranger claimed and filed a bug for, on a repository of the
// same name as the member's (D107): claimed per organization, so the member's is still
// unclaimed.
const strangerFiled = async (world: World, codeHostRepo: string) => {
  const { stranger } = world.tenants;
  const project = await world.app.db.prisma.project.create({
    data: {
      tenantId: stranger.tenantId,
      memberId: stranger.memberId,
      name: codeHostRepo.split('/')[1] ?? codeHostRepo,
      remoteUrl: `git@bitbucket.org:${codeHostRepo}.git`,
      codeHost: 'bitbucket',
      codeHostRepo,
    },
    select: { id: true },
  });
  const { run } = await runOnProject(world, 'stranger', 'triage', project.id);
  const signature: Signature = { issueId: unique('issue') };
  const ticketKey = unique('GLOBEX').toUpperCase();
  const answers = [
    await callTool(world, 'stranger', run.runToken, {
      name: 'claim_error_signature',
      arguments: { signature },
    }),
    await callTool(world, 'stranger', run.runToken, {
      name: 'report_created_ticket',
      arguments: { ticketKey, title: 'A bug of Globex', signature },
    }),
  ];
  expect(
    answers.map(({ status }) => status),
    JSON.stringify(answers),
  ).toEqual([200, 200]);
  return { signature, ticketKey };
};

// The error the stranger's triage filed: its signature, and the key of its bug.
interface Filed {
  signature: Signature;
  ticketKey: string;
}

// The member's triage on a repository the stranger's triage claimed an error of, filing its bug.
const triageCase = (
  door: TriageDoor,
  callOf: (filed: Filed, runToken: string, world: World) => Promise<ToolCall>,
) => {
  let call: ToolCall;
  return ownDoorWithIds({
    door,
    caller: developerRunner,
    arrange: async (world) => {
      const { run, projectId } = await runOnProject(world, 'developer', 'triage');
      const filed = await strangerFiled(world, await codeHostRepoOf(world, projectId));
      call = await callOf(filed, run.runToken, world);
      return { own: [], others: [filed.ticketKey], ids: { runToken: run.runToken } };
    },
    request: (_world, { runToken }) => toolCall(runToken, call),
    read: toolAnswer,
  });
};

// A key a ticket of the stranger's has, on their project: in the member's organization, a key
// nobody holds yet.
const strangersTicket = async (world: World) => {
  const { stranger } = world.tenants;
  const projectId = await projectOf(world.app.db.prisma, stranger);
  return ticketHeld(world, stranger, projectId);
};

proveDoors('workflow-mcp', [
  // The run's token, sent by its member's Runner only (D94): the teammate's and the stranger's runs'
  // tokens — each valid on its own member's Runner — are unknown on the member's.
  idDoor({
    door: 'POST /mcp',
    caller: developerRunner,
    arrange: async (world) => {
      const runs = await ofEachParty(async (party) =>
        heldRunOf(world, party, {
          actorType: 'planner',
          planId: await planOf(world.app.db.prisma, world.tenants[party]),
        }),
      );
      const runners = await runnersOf(world);
      await Promise.all(PARTIES.map((party) => runners[party].connect()));
      return {
        own: { runToken: runs.developer.runToken },
        stranger: { runToken: runs.stranger.runToken },
        teammate: { runToken: runs.teammate.runToken },
      };
    },
    request: ({ runToken }) => ({
      path: '/mcp',
      body: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
      headers: { accept: MCP_ACCEPT, [RUN_TOKEN_HEADER]: runToken },
    }),
  }),
  ownDoor({
    door: 'GET /mcp',
    caller: developerRunner,
    request: () => ({ path: '/mcp', headers: { accept: MCP_ACCEPT } }),
    ownStatus: NOT_ALLOWED.status,
  }),
  ownDoor({
    door: 'DELETE /mcp',
    caller: developerRunner,
    request: () => ({ path: '/mcp', headers: { accept: MCP_ACCEPT } }),
    ownStatus: NOT_ALLOWED.status,
  }),

  // The resolver's state: its tickets on its project, the items waiting for it — nobody else's.
  ownDoorWithIds({
    door: 'tool get_state',
    caller: developerRunner,
    arrange: async (world) => {
      const { run, projectId } = await runOnProject(world, 'developer', 'resolver');
      const own = await ticketHeld(world, world.tenants.developer, projectId);
      const others = await Promise.all(
        (['teammate', 'stranger'] as const).map(async (party) => {
          const person = world.tenants[party];
          const theirs = await projectOf(world.app.db.prisma, person);
          const ticket = await ticketHeld(world, person, theirs);
          return [ticket.key, await humanActionOf(world.app.db.prisma, person, theirs)];
        }),
      );
      return { own: [own.key], others: others.flat(), ids: { runToken: run.runToken } };
    },
    request: (_world, { runToken }) => toolCall(runToken, { name: 'get_state', arguments: {} }),
    read: toolAnswer,
  }),
  // A key the stranger's ticket has: claimed in the member's organization, theirs untouched.
  ownDoorWithIds({
    door: 'tool claim_ticket',
    caller: developerRunner,
    arrange: async (world) => {
      const { run } = await runOnProject(world, 'developer', 'resolver');
      const theirs = await strangersTicket(world);
      return {
        own: [theirs.key],
        others: [theirs.id],
        ids: { runToken: run.runToken, key: theirs.key },
      };
    },
    request: (_world, { runToken, key }) =>
      toolCall(runToken, { name: 'claim_ticket', arguments: { ticketKey: key } }),
    read: toolAnswer,
  }),
  // A ticket of the resolver's, by its key: the teammate's and the stranger's are tickets it does
  // not track.
  (() => {
    let runToken = '';
    return idDoor({
      door: 'tool update_ticket',
      caller: developerRunner,
      arrange: async (world) => {
        const { run, projectId } = await runOnProject(world, 'developer', 'resolver');
        runToken = run.runToken;
        const own = await ticketHeld(world, world.tenants.developer, projectId);
        const teammate = await ticketHeld(
          world,
          world.tenants.teammate,
          await projectOf(world.app.db.prisma, world.tenants.teammate),
        );
        const stranger = await strangersTicket(world);
        return {
          own: { ticketKey: own.key },
          stranger: { ticketKey: stranger.key },
          teammate: { ticketKey: teammate.key },
        };
      },
      request: ({ ticketKey }) =>
        toolCall(runToken, {
          name: 'update_ticket',
          arguments: { ticketKey, notes: 'A note of the audit' },
        }),
      read: toolAnswer,
    });
  })(),
  ownDoorWithIds({
    door: 'tool add_human_action',
    caller: developerRunner,
    arrange: async (world) => {
      const { run } = await runOnProject(world, 'developer', 'resolver');
      const theirs = await strangersTicket(world);
      return { own: [], others: [theirs.id], ids: { runToken: run.runToken, key: theirs.key } };
    },
    request: (_world, { runToken, key }) =>
      toolCall(runToken, {
        name: 'add_human_action',
        arguments: {
          ticketKey: key,
          message: 'Look at this ticket of the audit',
        },
      }),
    read: toolAnswer,
  }),
  // The open pull requests of its repository, each with the ticket that tracks it: in the member's
  // organization, on any member's project of the repository — a pull request is tracked once in the
  // organization (D61), so the teammate's ticket is the member's to see —, never the stranger's
  // ticket on their repository of the same name.
  ownDoorWithIds({
    door: 'tool list_pull_requests',
    caller: developerRunner,
    arrange: async (world) => {
      await vendorCredentialsOf(world, 'bitbucket');
      const { run, projectId } = await runOnProject(world, 'developer', 'resolver');
      const slug = await codeHostRepoOf(world, projectId);
      const own = await ticketHeld(world, world.tenants.developer, projectId, 7);
      // A ticket of the teammate's and of the stranger's on a project of theirs of the same
      // repository, tracking a pull request of it: their key.
      const theirs = async (party: 'teammate' | 'stranger', pullRequestId: number) => {
        const person = world.tenants[party];
        const { id } = await world.app.db.prisma.project.create({
          data: {
            tenantId: person.tenantId,
            memberId: person.memberId,
            name: slug.split('/')[1] ?? slug,
            remoteUrl: `git@bitbucket.org:${slug}.git`,
            codeHost: 'bitbucket',
            codeHostRepo: slug,
          },
          select: { id: true },
        });
        return (await ticketHeld(world, person, id, pullRequestId)).key;
      };
      await theirs('teammate', 8);
      const strangers = await theirs('stranger', 9);
      const pullRequest = (id: number): BitbucketPullRequest => ({
        id,
        title: `Pull request ${id}`,
        state: 'OPEN',
        source: {
          branch: { name: `fix/pull-request-${id}` },
          repository: { full_name: slug },
        },
        destination: { repository: { full_name: slug } },
      });
      world.app.vendors.answer(
        new RegExp(`/repositories/${slug}/pullrequests\\?state=OPEN`),
        pageSchema(pullRequestSchema),
        { values: [7, 8, 9].map(pullRequest) },
      );
      return {
        own: [own.key],
        others: [strangers],
        ids: { runToken: run.runToken, since: String(world.app.vendors.calls.length) },
      };
    },
    request: (_world, { runToken }) =>
      toolCall(runToken, { name: 'list_pull_requests', arguments: {} }),
    read: toolAnswer,
    after: (world, { since }) => readWithOwnCredential(world, Number(since)),
  }),
  codeHostCase(
    'tool get_pull_request',
    { name: 'get_pull_request', arguments: { pullRequestId: 7 } },
    ({ app }) =>
      app.vendors.answer(/\/pullrequests\/7$/, pullRequestSchema, {
        id: 7,
        title: 'Pull request 7',
        state: 'OPEN',
      }),
  ),
  codeHostCase(
    'tool list_pull_request_comments',
    { name: 'list_pull_request_comments', arguments: { pullRequestId: 7 } },
    ({ app }) => {
      app.vendors.answer(/\/pullrequests\/7\/comments/, pageSchema(commentSchema), {
        values: [{ id: 1, content: { raw: 'A comment' } }],
      });
      // Private: everyone who comments there is heard (D212).
      app.vendors.answer(/\/repositories\/[^/]+\/[^/]+$/, repositorySchema, {
        full_name: 'acme/private',
        is_private: true,
      });
    },
  ),

  // The failed jobs of a red CI build, read over REST with the member's CI credential (D163): the
  // build's link selects the reader and names its pipeline and number, and the build endpoint of the
  // member's organization is asked with the member's token, never a teammate's or a stranger's.
  ownDoorWithIds({
    door: 'tool list_ci_jobs',
    caller: developerRunner,
    arrange: async (world) => {
      await vendorCredentialsOf(world, 'buildkite');
      const { run } = await runOnProject(world, 'developer', 'resolver');
      world.app.vendors.answer(/\/pipelines\/my-pipeline\/builds\/42$/, buildkiteBuildJobsSchema, {
        jobs: [{ id: 'job-1', type: 'script', state: 'failed', name: 'tests' }],
      });
      return {
        own: [],
        others: [],
        ids: { runToken: run.runToken, since: String(world.app.vendors.calls.length) },
      };
    },
    request: (_world, { runToken }) =>
      toolCall(runToken, {
        name: 'list_ci_jobs',
        arguments: { build: 'https://buildkite.com/acme/my-pipeline/builds/42' },
      }),
    read: toolAnswer,
    after: (world, { since }) => readWithOwnCredential(world, Number(since), 'buildkite'),
  }),
  // The tail of a failed job's log, read over REST with the member's CI credential (D163): the log
  // endpoint is asked with the member's token only.
  ownDoorWithIds({
    door: 'tool read_ci_log',
    caller: developerRunner,
    arrange: async (world) => {
      await vendorCredentialsOf(world, 'buildkite');
      const { run } = await runOnProject(world, 'developer', 'resolver');
      world.app.vendors.answerText(/\/jobs\/job-1\/log$/, 'the failing step output', 5000);
      return {
        own: [],
        others: [],
        ids: { runToken: run.runToken, since: String(world.app.vendors.calls.length) },
      };
    },
    request: (_world, { runToken }) =>
      toolCall(runToken, {
        name: 'read_ci_log',
        arguments: { build: 'https://buildkite.com/acme/my-pipeline/builds/42', jobId: 'job-1' },
      }),
    read: toolAnswer,
    after: (world, { since }) => readWithOwnCredential(world, Number(since), 'buildkite'),
  }),

  // An error the stranger's triage claimed and filed: the member's claims it in its organization,
  // never told the stranger's bug.
  triageCase('tool claim_error_signature', ({ signature }) =>
    Promise.resolve({ name: 'claim_error_signature', arguments: { signature } }),
  ),
  triageCase('tool report_created_ticket', async ({ signature }, runToken, world) => {
    const answer = await callTool(world, 'developer', runToken, {
      name: 'claim_error_signature',
      arguments: {
        signature,
      },
    });
    expect(answer.status, JSON.stringify(answer.body)).toBe(200);
    return {
      name: 'report_created_ticket',
      arguments: {
        ticketKey: unique('ACME').toUpperCase(),
        title: 'A bug of the audit',
        signature,
      },
    };
  }),

  // The planner's plan, its drafts: the run's.
  ownDoorWithIds({
    door: 'tool get_plan',
    caller: developerRunner,
    arrange: async (world) => {
      const plans = await plansOf(world);
      const run = await runOnPlan(world, 'developer', 'planner', plans.developer);
      const draftsOf = ({ ticketId, adrId, termId }: PlanRows) => [ticketId, adrId, termId];
      return {
        own: draftsOf(plans.developer),
        others: [...draftsOf(plans.teammate), ...draftsOf(plans.stranger)],
        ids: { runToken: run.runToken },
      };
    },
    request: (_world, { runToken }) => toolCall(runToken, { name: 'get_plan', arguments: {} }),
    read: toolAnswer,
  }),
  // A repository added by its name: the member's; the teammate's and the stranger's are names of
  // no repository of theirs.
  (() => {
    let runToken = '';
    return idDoor({
      door: 'tool update_plan',
      caller: developerRunner,
      arrange: async (world) => {
        const plans = await plansOf(world);
        runToken = (await runOnPlan(world, 'developer', 'planner', plans.developer)).runToken;
        const spare = (party: Party) => nameOf(world, plans[party].spareProjectId);
        return {
          own: { repository: await spare('developer') },
          stranger: { repository: await spare('stranger') },
          teammate: { repository: await spare('teammate') },
        };
      },
      request: ({ repository }) =>
        toolCall(runToken, { name: 'update_plan', arguments: { addRepositories: [repository] } }),
      read: toolAnswer,
    });
  })(),
  draftCase(
    'planner',
    'tool save_ticket_draft',
    ({ ticketId }) => ticketId,
    (id, repository) => ({
      name: 'save_ticket_draft',
      arguments: {
        id,
        repository,
        type: 'task',
        title: 'A ticket draft of the audit',
        impactedService: 'api',
        storyPoints: 3,
        description: 'What it changes',
      },
    }),
  ),
  draftCase(
    'planner',
    'tool delete_ticket_draft',
    ({ ticketId }) => ticketId,
    (id) => ({ name: 'delete_ticket_draft', arguments: { id } }),
  ),
  draftCase(
    'planner',
    'tool save_adr_draft',
    ({ adrId }) => adrId,
    (id) => ({
      name: 'save_adr_draft',
      arguments: {
        id,
        title: 'An ADR of the audit',
        tags: ['audit', 'isolation'],
        body: 'What was decided',
      },
    }),
  ),
  draftCase(
    'planner',
    'tool delete_adr_draft',
    ({ adrId }) => adrId,
    (id) => ({ name: 'delete_adr_draft', arguments: { id } }),
  ),
  draftCase(
    'planner',
    'tool save_domain_term',
    ({ termId }) => termId,
    (id) => ({
      name: 'save_domain_term',
      arguments: { id, term: unique('Term'), definition: 'What it means' },
    }),
  ),
  draftCase(
    'planner',
    'tool delete_domain_term',
    ({ termId }) => termId,
    (id) => ({ name: 'delete_domain_term', arguments: { id } }),
  ),
  // Questions asked: on the run's plan, every open one of it withdrawn — none of another plan's.
  ownDoorWithIds({
    door: 'tool ask_questions',
    caller: developerRunner,
    arrange: async (world) => {
      const plans = await plansOf(world);
      const run = await runOnPlan(world, 'developer', 'planner', plans.developer);
      return {
        own: [],
        others: [plans.teammate.questionId, plans.stranger.questionId],
        ids: { runToken: run.runToken },
      };
    },
    request: (_world, { runToken }) =>
      toolCall(runToken, {
        name: 'ask_questions',
        arguments: {
          questions: [{ question: 'Which one?', recommendation: 'This one', why: 'It is simpler' }],
        },
      }),
    read: toolAnswer,
  }),

  // The publisher's plan: the run's, its drafts to publish.
  ownDoorWithIds({
    door: 'tool get_plan_for_publish',
    caller: developerRunner,
    arrange: async (world) => {
      const plans = await plansOf(world, false);
      const run = await runOnPlan(world, 'developer', 'publisher', plans.developer);
      return {
        own: [plans.developer.ticketId],
        others: [plans.teammate.ticketId, plans.stranger.ticketId],
        ids: { runToken: run.runToken },
      };
    },
    request: (_world, { runToken }) =>
      toolCall(runToken, { name: 'get_plan_for_publish', arguments: {} }),
    read: toolAnswer,
  }),
  draftCase(
    'publisher',
    'tool record_published',
    ({ ticketId }) => ticketId,
    (id) => ({
      name: 'record_published',
      arguments: { id, item: 'ticket', key: unique('ACME').toUpperCase() },
    }),
  ),
  draftCase(
    'publisher',
    'tool record_publish_error',
    ({ ticketId }) => ticketId,
    (id) => ({
      name: 'record_publish_error',
      arguments: { id, item: 'ticket', message: 'The tracker refused it' },
    }),
  ),
]);
