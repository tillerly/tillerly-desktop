import { randomBytes, randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { RUNNER_PROTOCOL_VERSION } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { DEFAULT_HARNESS_KEY } from '../../src/harnesses/harnesses.constants';
import type { MutableNotificationKind } from '@tillerly/runner/protocol/notifications/notifications.types';
import { SettingsService } from '../../src/settings/settings.service';
import { HumanActionsService } from '../../src/work/human-actions/human-actions.service';
import {
  idDoor,
  ofEachParty,
  ownDoor,
  ownDoorWithIds,
  proveDoors,
  streamDoor,
  type Party,
  type World,
} from './door-proofs';
import { planOf, projectOf } from './rows';
import { heldRunOf, runnersOf, selectedHarnessOf, triageableOf, type HeldRun } from './runners';
import type { DoorBodyOf } from './door-bodies';
import { madeSchema, type Person } from './tenants';

// A member's Runner (D54, D55): its token, paired to one member, is all it shows the API, and every
// route of its side acts for that member — the jobs and the asks its stream pushes, the configuration
// it reads, the reports it sends: of the harnesses, a scan, the usage, the worktrees, and of each run
// it holds. Each door is called by the caller's Runner, against the teammate's and the stranger's,
// each paired and, where the door needs it, connected and holding runs of their own (runners.ts).

const PARTIES: readonly Party[] = ['developer', 'teammate', 'stranger'];

// A kind muted by each party alone, none the default's (session_failed).
const MUTED_APART: Readonly<Record<Party, MutableNotificationKind>> = {
  developer: 'build_failed',
  teammate: 'pull_request_opened',
  stranger: 'human_action',
};

const mutedApart = async (world: World): Promise<void> => {
  const settings = world.app.get(SettingsService);
  for (const party of PARTIES) {
    await settings.saveMutes(world.tenants[party].userId, { muted: [MUTED_APART[party]] });
  }
};

const unique = (prefix: string): string => `${prefix}-${randomUUID().slice(0, 8)}`;

const asRunner =
  (party: Party = 'developer') =>
  async (world: World) =>
    (await runnersOf(world))[party].caller;

// A run each party's Runner holds — a planner's, on a plan of theirs, so that one member holds as
// many as a case needs (runs_one_active_per_slot_key binds only runs on a project) —, each Runner
// connected again with every run it holds: followed by the API from then on.
const heldRunsOf = async (world: World): Promise<Record<Party, HeldRun>> => {
  const prisma = world.app.db.prisma;
  const runs = await ofEachParty(async (party) =>
    heldRunOf(world, party, {
      actorType: 'planner',
      planId: await planOf(prisma, world.tenants[party]),
    }),
  );
  const runners = await runnersOf(world);
  await Promise.all(PARTIES.map((party) => runners[party].connect()));
  return runs;
};

const runIds = (runs: Record<Party, HeldRun>) => ({
  own: { id: runs.developer.runId },
  stranger: { id: runs.stranger.runId },
  teammate: { id: runs.teammate.runId },
});

// The reports of a run, each a door with its body (none for its acceptance).
type ReportDoor =
  | 'POST /api/runner/runs/:id/accepted'
  | 'POST /api/runner/runs/:id/logs'
  | 'POST /api/runner/runs/:id/init'
  | 'POST /api/runner/runs/:id/result'
  | 'POST /api/runner/runs/:id/permission-requests';

// A report of a run, as the caller's Runner sends it, on each party's run it holds.
const reportCase = <Door extends ReportDoor>(door: Door, body?: DoorBodyOf<Door>) =>
  idDoor({
    door,
    caller: asRunner(),
    arrange: async (world) => runIds(await heldRunsOf(world)),
    request: ({ id }) => ({ path: door.replace('POST ', '').replace(':id', id), body }),
  });

// The person's repositories folder (D179) and a project's clone in it, distinct for each party.
const placedOf = async ({ app }: World, person: Person, party: Party) => {
  const reposRoot = `/repos/${unique(party)}`;
  await app.db.prisma.userSettings.upsert({
    where: { userId: person.userId },
    create: { userId: person.userId, reposRoot },
    update: { reposRoot },
  });
  const projectId = await projectOf(app.db.prisma, person);
  const { path } = await app.db.prisma.project.update({
    where: { id: projectId },
    data: { path: `${reposRoot}/${unique('clone')}` },
    select: { path: true },
  });
  return [reposRoot, path ?? ''];
};

// A value the caller's Runner reports that the teammate's and the stranger's views must not show,
// read from each of theirs after the report: their harnesses, their scan, their worktrees.
const notShownToOthers = async (
  world: World,
  door:
    | 'GET /api/tenants/:tenantId/harnesses'
    | 'GET /api/tenants/:tenantId/projects/scan'
    | 'GET /api/tenants/:tenantId/harnesses/:id/usage'
    | 'GET /api/tenants/:tenantId/worktrees',
  path: string,
  values: string[],
): Promise<void> => {
  for (const party of ['teammate', 'stranger'] as const) {
    const answer = await world.tenants[party].caller.call(door, path);
    expect(values.filter((value) => JSON.stringify(answer.body).includes(value))).toEqual([]);
  }
};

// What the party does on the dashboard that the API pushes to their Runner, on their member's stream:
// a triage started — its job, which their Runner takes —, and a session of theirs stopped.
const askRunner = async (
  world: World,
  party: Party,
  { projectId, held }: { projectId: string; held: HeldRun },
): Promise<void> => {
  const caller = world.tenants[party].caller;
  const runner = (await runnersOf(world))[party];
  const { id } = await caller.read(
    madeSchema,
    'POST /api/tenants/:tenantId/projects/:id/triage',
    `/api/tenants/:tenantId/projects/${projectId}/triage`,
  );
  await runner.heard(id);
  await runner.caller.ok('POST /api/runner/runs/:id/accepted', `/api/runner/runs/${id}/accepted`);
  await caller.ok(
    'POST /api/tenants/:tenantId/runs/:id/cancel',
    `/api/tenants/:tenantId/runs/${held.runId}/cancel`,
  );
  await runner.heard(held.runId);
};

// Until the Runner's stream carried the value: the push follows the answer of the door that asked it.
// What the stream's case arranged for each party: the project whose triage it starts, the run of
// theirs it stops.
interface Asked {
  projectId: string;
  held: HeldRun;
}

proveDoors('runner', [
  // The stream pushes the member's own — their triage's job with their credential, their session
  // stopped — and nothing pushed for the teammate's Runner or the stranger's, which hear their own
  // (the control). Jobs are taken, as a Runner takes them: none waits for its timeout behind the
  // cases after it.
  (() => {
    let asked: Record<Party, Asked>;
    return streamDoor({
      door: 'GET /api/runner/events',
      arrange: async (world) => {
        const triages = await ofEachParty((party) => triageableOf(world, party));
        const runs = await heldRunsOf(world);
        asked = await ofEachParty((party) =>
          Promise.resolve({ projectId: triages[party].projectId, held: runs[party] }),
        );
        const { developer } = await runnersOf(world);
        return {
          events: developer.events,
          own: [runs.developer.runId, triages.developer.apiKey],
          others: [
            runs.teammate.runId,
            runs.stranger.runId,
            triages.teammate.apiKey,
            triages.stranger.apiKey,
          ],
        };
      },
      act: async (world) => {
        for (const party of ['teammate', 'stranger', 'developer'] as const) {
          await askRunner(world, party, asked[party]);
        }
      },
    });
  })(),

  // The Runner app's notifications (D158) push the member's own — a human action opened for them —
  // and nothing opened for the teammate or the stranger, whose apps hear their own (the control). The
  // item's words are its notification's title.
  (() => {
    let marks: Record<Party, string>;
    return streamDoor({
      door: 'GET /api/runner/notifications',
      arrange: async (world) => {
        marks = await ofEachParty((party) => Promise.resolve(unique(`asks-${party}`)));
        const runners = await runnersOf(world);
        await Promise.all(PARTIES.map((party) => runners[party].listen()));
        return {
          events: runners.developer.events,
          own: [marks.developer],
          others: [marks.teammate, marks.stranger],
        };
      },
      act: async (world) => {
        const humanActions = world.app.get(HumanActionsService);
        for (const party of ['teammate', 'stranger', 'developer'] as const) {
          const person = world.tenants[party];
          await humanActions.add({
            owner: person,
            projectId: await projectOf(world.app.db.prisma, person),
            actorType: 'resolver',
            slot: 1,
            ticketKey: unique('ACME'),
            message: marks[party],
          });
        }
      },
    });
  })(),

  // Its member's notification mutes (D161): theirs only, each party's another kind.
  ownDoor({
    door: 'GET /api/runner/notification-mutes',
    caller: asRunner(),
    arrange: async (world) => {
      await mutedApart(world);
      return {
        own: [MUTED_APART.developer],
        others: [MUTED_APART.teammate, MUTED_APART.stranger],
      };
    },
    request: () => ({ path: '/api/runner/notification-mutes' }),
  }),

  // Its member's mutes replaced: the teammate's and the stranger's as they were.
  ownDoor({
    door: 'PUT /api/runner/notification-mutes',
    caller: asRunner(),
    arrange: async (world) => {
      await mutedApart(world);
      return { own: ['session_failed'], others: [] };
    },
    request: () => ({
      path: '/api/runner/notification-mutes',
      body: { muted: ['session_failed'] },
    }),
    after: async (world) => {
      const settings = world.app.get(SettingsService);
      for (const party of ['teammate', 'stranger'] as const) {
        expect(await settings.mutesOf(world.tenants[party].userId)).toEqual({
          muted: [MUTED_APART[party]],
        });
      }
    },
  }),

  // Its member's folder, clones and harnesses' paths (D56): theirs only.
  ownDoor({
    door: 'GET /api/runner/configuration',
    caller: asRunner(),
    arrange: async (world) => {
      const [own, teammate, stranger] = await Promise.all(
        PARTIES.map((party) => placedOf(world, world.tenants[party], party)),
      );
      return { own: own ?? [], others: [...(teammate ?? []), ...(stranger ?? [])] };
    },
    request: () => ({ path: '/api/runner/configuration' }),
  }),

  // A hello reporting the teammate's and the stranger's runs, with their tokens, beside its own: the
  // API follows its own again, and theirs stay their Runners' — written by nobody, still reported by
  // their Runner only, and the caller's told to stop them, as runs that are not its member's.
  (() => {
    let runs: Record<Party, HeldRun>;
    return ownDoorWithIds({
      door: 'POST /api/runner/hello',
      caller: asRunner(),
      arrange: async (world) => {
        runs = await heldRunsOf(world);
        const { developer } = await runnersOf(world);
        await developer.open();
        return {
          own: [],
          others: [runs.teammate.runId, runs.stranger.runId],
          ids: { since: String(developer.events.length) },
        };
      },
      request: () => ({
        path: '/api/runner/hello',
        body: {
          harnesses: [],
          runs: PARTIES.map((party) => runs[party]),
          protocolVersion: RUNNER_PROTOCOL_VERSION,
          capabilities: [],
          version: '1.0.0',
        },
      }),
      after: async (world, { since }) => {
        const runners = await runnersOf(world);
        for (const party of ['teammate', 'stranger'] as const) {
          const { runId } = runs[party];
          await runners.developer.heard(runId);
          expect(
            runners.developer
              .pushedSince(Number(since), 'cancel')
              .some(({ data }) => data.includes(runId)),
          ).toBe(true);
          const door = 'POST /api/runner/runs/:id/accepted';
          const path = `/api/runner/runs/${runId}/accepted`;
          expect((await runners.developer.caller.call(door, path)).status).toBe(404);
          expect((await runners[party].caller.call(door, path)).status).toBe(204);
        }
      },
    });
  })(),

  // A report of the harnesses on its machine: its member's configuration of them, nobody else's.
  ownDoorWithIds({
    door: 'POST /api/runner/harnesses',
    caller: asRunner(),
    arrange: async (world) => {
      await Promise.all(PARTIES.map((party) => selectedHarnessOf(world, party)));
      return { own: [], others: [], ids: { binaryPath: `/opt/${unique('developer')}/claude` } };
    },
    request: (_world, { binaryPath }) => ({
      path: '/api/runner/harnesses',
      body: {
        askedAt: null,
        harnesses: [
          {
            key: DEFAULT_HARNESS_KEY,
            binaryPath,
            version: '2.0.0',
            ok: true,
            message: '',
            servers: null,
            checkedAt: new Date().toISOString(),
          },
        ],
      },
    }),
    after: (world, { binaryPath }) =>
      notShownToOthers(
        world,
        'GET /api/tenants/:tenantId/harnesses',
        '/api/tenants/:tenantId/harnesses',
        [binaryPath],
      ),
  }),

  // A scan of its member's folder, listing a repository the teammate and the stranger each have a
  // project of at the same path: its member's projects only. The folder is the member's, as the
  // scan the dashboard asked.
  ownDoorWithIds({
    door: 'POST /api/runner/scan',
    caller: asRunner(),
    arrange: async (world) => {
      const slug = `acme/${unique('scanned')}`;
      const root = `/repos/${unique('folder')}`;
      const path = `${root}/${unique('shared')}`;
      const { developer } = world.tenants;
      await world.app.db.prisma.userSettings.upsert({
        where: { userId: developer.userId },
        create: { userId: developer.userId, reposRoot: root },
        update: { reposRoot: root },
      });
      const others = await Promise.all(
        (['teammate', 'stranger'] as const).map(async (party) => {
          const person = world.tenants[party];
          const { id } = await world.app.db.prisma.project.create({
            data: {
              tenantId: person.tenantId,
              memberId: person.memberId,
              name: slug.split('/')[1] ?? slug,
              path,
              remoteUrl: `git@bitbucket.org:${slug}.git`,
              codeHost: 'bitbucket',
              codeHostRepo: slug,
            },
            select: { id: true },
          });
          return id;
        }),
      );
      return { own: [], others, ids: { slug, root, path } };
    },
    request: (world, { slug, root, path }) => ({
      path: '/api/runner/scan',
      body: {
        askedAt: null,
        // The tenant that asked it: the caller's, where their member's projects go.
        tenantId: world.tenants.developer.tenantId,
        scan: {
          outcome: 'listed',
          root,
          repositories: [
            {
              name: slug.split('/')[1] ?? slug,
              path,
              remoteUrl: `git@bitbucket.org:${slug}.git`,
              baseBranch: 'main',
            },
          ],
          inFolder: [],
        },
      },
    }),
    after: (world, { path }) =>
      notShownToOthers(
        world,
        'GET /api/tenants/:tenantId/projects/scan',
        '/api/tenants/:tenantId/projects/scan',
        [path],
      ),
  }),

  // What it read of the plan usage: its member's harness's, shown to nobody else.
  ownDoorWithIds({
    door: 'POST /api/runner/usage',
    caller: asRunner(),
    arrange: async (world) => {
      const harnesses = await ofEachParty((party) => selectedHarnessOf(world, party));
      return {
        own: [],
        others: [],
        ids: { label: unique('window'), harnessId: harnesses.developer },
      };
    },
    request: (_world, { label }) => ({
      path: '/api/runner/usage',
      body: {
        key: DEFAULT_HARNESS_KEY,
        askedAt: null,
        reading: { outcome: 'ok', windows: [{ label, percent: 42, resets: null }], details: null },
      },
    }),
    after: async (world, { label, harnessId }) => {
      const own = await world.tenants.developer.caller.call(
        'GET /api/tenants/:tenantId/harnesses/:id/usage',
        `/api/tenants/:tenantId/harnesses/${harnessId}/usage`,
      );
      expect(JSON.stringify(own.body)).toContain(label);
      await notShownToOthers(
        world,
        'GET /api/tenants/:tenantId/harnesses/:id/usage',
        `/api/tenants/:tenantId/harnesses/${harnessId}/usage`,
        [label],
      );
    },
  }),

  // The worktrees on its machine: its member's listing, shown to nobody else.
  ownDoorWithIds({
    door: 'POST /api/runner/worktrees',
    caller: asRunner(),
    arrange: async (world) => {
      await (await runnersOf(world)).developer.connect();
      return { own: [], others: [], ids: { branch: unique('fix/developer'), path: unique('/wt') } };
    },
    request: (_world, { branch, path }) => ({
      path: '/api/runner/worktrees',
      body: {
        askedAt: null,
        failure: null,
        removal: null,
        worktrees: [
          {
            id: randomBytes(8).toString('hex'),
            layout: 'slot',
            path,
            folder: 'ACME-1',
            slot: 1,
            clone: '/repos/clone',
            repository: 'clone',
            remoteUrl: 'git@bitbucket.org:acme/clone.git',
            branch,
            changedAt: null,
            uncommitted: false,
            notPushed: 0,
            unread: null,
          },
        ],
      },
    }),
    after: (world, { branch, path }) =>
      notShownToOthers(
        world,
        'GET /api/tenants/:tenantId/worktrees',
        '/api/tenants/:tenantId/worktrees',
        [branch, path],
      ),
  }),

  // A report of a run is its member's Runner's only: of the teammate's run or the stranger's —
  // each followed, held by their own Runner —, refused as one the API does not follow.
  reportCase('POST /api/runner/runs/:id/accepted'),
  reportCase('POST /api/runner/runs/:id/logs', {
    lines: [{ seq: 1, kind: 'text', message: 'A line of the audit' }],
  }),
  reportCase('POST /api/runner/runs/:id/init', {
    type: 'init',
    sessionId: unique('session'),
    mcpServers: [],
  }),
  reportCase('POST /api/runner/runs/:id/result', {
    ended: 'finished',
    result: null,
    failure: null,
    sessionId: null,
  }),
  // A Permission request (D154): stored for the run of its member's Runner only, nothing written of
  // the teammate's run or the stranger's.
  reportCase('POST /api/runner/runs/:id/permission-requests', {
    id: randomUUID(),
    kind: 'command',
    target: 'gcloud auth print-access-token',
    detail: null,
  }),
]);
