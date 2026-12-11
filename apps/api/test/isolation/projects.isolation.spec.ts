import { randomUUID } from 'node:crypto';
import {
  branchRefSchema,
  pageSchema,
  pullRequestSchema,
  repositorySchema,
} from '../../src/providers/atlassian/code-host/bitbucket.validators';
import type { DoorBodyOf } from './door-bodies';
import {
  idDoor,
  ofEachParty,
  ownDoor,
  ownDoorWithIds,
  proveDoors,
  type Ids,
  type Party,
  type World,
} from './door-proofs';
import { projectOf } from './rows';
import { runnersOf } from './runners';
import type { Person } from './tenants';

// Projects (D48): a member's — their repositories, their source, their Runner's listing of their
// folder. A teammate's project is no more theirs than a stranger's.

const PARTIES: readonly Party[] = ['developer', 'teammate', 'stranger'];

const unique = (prefix: string): string => `${prefix}-${randomUUID().slice(0, 8)}`;

// A project of each party's, a repository of the code host.
const projectsOf = async ({ app, tenants }: World): Promise<Record<Party, string>> => {
  const [developer, teammate, stranger] = await Promise.all(
    PARTIES.map((party) => projectOf(app.db.prisma, tenants[party])),
  );
  return { developer, teammate, stranger };
};

// A project of the person's on the repository given: two members may each have one of it (D48).
const projectOn = async ({ app }: World, person: Person, slug: string): Promise<string> => {
  const { id } = await app.db.prisma.project.create({
    data: {
      tenantId: person.tenantId,
      memberId: person.memberId,
      name: slug.split('/')[1] ?? slug,
      path: `/repos/${unique('clone')}`,
      remoteUrl: `git@bitbucket.org:${slug}.git`,
      codeHost: 'bitbucket',
      codeHostRepo: slug,
    },
    select: { id: true },
  });
  return id;
};

// The built-in connector of the person's of a key (D30): every member has their own.
const connectorOf = async ({ app }: World, person: Person, key: string): Promise<string> => {
  const { id } = await app.db.prisma.connector.findUniqueOrThrow({
    where: { memberId_key: { memberId: person.memberId, key } },
    select: { id: true },
  });
  return id;
};

const connectorsOf = (world: World, key: string): Promise<Record<Party, Ids<'connectorId'>>> =>
  ofEachParty(async (party) => ({
    connectorId: await connectorOf(world, world.tenants[party], key),
  }));

// The member's Bitbucket credential, which reads the code host for them (D31).
const withBitbucket = async (world: World): Promise<void> => {
  const { developer } = world.tenants;
  await developer.caller.ok(
    'PUT /api/tenants/:tenantId/connectors/:id/credential',
    `/api/tenants/:tenantId/connectors/${await connectorOf(world, developer, 'bitbucket')}/credential`,
    { label: 'Audit', username: 'developer@acme.example', token: 'a-bitbucket-token' },
  );
};

const sourceOf = async (
  { app }: World,
  person: Person,
  projectsSource: 'folder' | 'code_host',
  reposRoot: string | null = null,
): Promise<void> => {
  await app.db.prisma.memberSettings.upsert({
    where: { memberId: person.memberId },
    create: { memberId: person.memberId, projectsSource },
    update: { projectsSource },
  });
  // The folder is the person's (D179).
  await app.db.prisma.userSettings.upsert({
    where: { userId: person.userId },
    create: { userId: person.userId, reposRoot },
    update: { reposRoot },
  });
};

// A project of the person's whose triage may run: enabled, with their own Logs connector.
const triageableOf = async (world: World, person: Person): Promise<string> => {
  const prisma = world.app.db.prisma;
  const projectId = await projectOf(prisma, person);
  await prisma.project.update({ where: { id: projectId }, data: { enabled: true } });
  await prisma.projectConnector.create({
    data: { projectId, role: 'logs', connectorId: await connectorOf(world, person, 'datadog') },
  });
  return projectId;
};

// The member's Runner, paired and connected (runners.ts): its stream open and its hello said
// (D85), so that what the dashboard asks of it is asked.
const connectRunner = async (world: World): Promise<void> => {
  await (await runnersOf(world)).developer.connect();
};

// PATCH /api/tenants/:tenantId/projects/:id with a connector of a role in its body: the project is the member's,
// the connector each party's.
// The connectors of a project's change, by role, as the body of PATCH /api/tenants/:tenantId/projects/:id names them.
type ProjectConnections = NonNullable<
  DoorBodyOf<'PATCH /api/tenants/:tenantId/projects/:id'>['connectors']
>;

const connectorCase = (role: 'tickets' | 'documentation' | 'logs', key: string) => {
  let projectId = '';
  const connections: Record<typeof role, (connectorId: string) => ProjectConnections> = {
    tickets: (connectorId) => ({ tickets: { connectorId, projectKey: 'ACME', label: null } }),
    documentation: (connectorId) => ({
      documentation: { connectorId, adrLocation: null, domainLocation: null },
    }),
    logs: (connectorId) => ({ logs: { connectorId } }),
  };
  return idDoor({
    door: 'PATCH /api/tenants/:tenantId/projects/:id',
    arrange: async (world) => {
      projectId = await projectOf(world.app.db.prisma, world.tenants.developer);
      const ids = await connectorsOf(world, key);
      return { own: ids.developer, teammate: ids.teammate, stranger: ids.stranger };
    },
    request: ({ connectorId }) => ({
      path: `/api/tenants/:tenantId/projects/${projectId}`,
      body: { connectors: connections[role](connectorId) },
    }),
  });
};

proveDoors('projects', [
  ownDoor({
    door: 'GET /api/tenants/:tenantId/projects',
    arrange: async (world) => {
      const projects = await projectsOf(world);
      return { own: [projects.developer], others: [projects.teammate, projects.stranger] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/projects' }),
  }),
  ownDoor({
    door: 'GET /api/tenants/:tenantId/projects/scan',
    request: () => ({ path: '/api/tenants/:tenantId/projects/scan' }),
  }),
  // The code host's repositories, each with the caller's project of it: never the teammate's nor
  // the stranger's of the same repository.
  ownDoor({
    door: 'GET /api/tenants/:tenantId/projects/import',
    arrange: async (world) => {
      await withBitbucket(world);
      const slug = `acme/${unique('shared')}`;
      const projects = await ofEachParty((party) => projectOn(world, world.tenants[party], slug));
      world.app.vendors.answer(/\/repositories\?role=member/, pageSchema(repositorySchema), {
        values: [{ full_name: slug, mainbranch: { name: 'main' } }],
      });
      return {
        own: [slug, projects.developer],
        others: [projects.teammate, projects.stranger],
      };
    },
    request: () => ({ path: '/api/tenants/:tenantId/projects/import?query=shared' }),
  }),
  // A repository the teammate and the stranger have a project of: the caller's import adds their
  // own, and touches neither of theirs.
  ownDoorWithIds({
    door: 'POST /api/tenants/:tenantId/projects/import',
    arrange: async (world) => {
      await withBitbucket(world);
      await sourceOf(world, world.tenants.developer, 'code_host');
      const slug = `acme/${unique('imported')}`;
      const teammate = await projectOn(world, world.tenants.teammate, slug);
      const stranger = await projectOn(world, world.tenants.stranger, slug);
      world.app.vendors.answer(new RegExp(`/repositories/${slug}$`), repositorySchema, {
        full_name: slug,
        mainbranch: { name: 'main' },
      });
      return { own: [], others: [teammate, stranger], ids: { slug } };
    },
    request: (_world, { slug }) => ({
      path: '/api/tenants/:tenantId/projects/import',
      body: { codeHost: 'bitbucket', repositories: [slug] },
    }),
  }),
  // Where the caller's projects come from moves their projects only, both ways.
  ownDoor({
    door: 'PUT /api/tenants/:tenantId/projects/source',
    arrange: async (world) => {
      await sourceOf(world, world.tenants.developer, 'folder');
      await sourceOf(world, world.tenants.teammate, 'folder');
      const projects = await projectsOf(world);
      return { own: [], others: [projects.teammate, projects.stranger] };
    },
    request: () => ({
      path: '/api/tenants/:tenantId/projects/source',
      body: { source: 'code_host' },
    }),
  }),
  ownDoor({
    door: 'PUT /api/tenants/:tenantId/projects/source',
    arrange: async (world) => {
      await sourceOf(world, world.tenants.developer, 'code_host');
      await sourceOf(world, world.tenants.teammate, 'code_host');
      const prisma = world.app.db.prisma;
      // Projects with no path, as an import leaves them: the folder marks them missing.
      const projects = await projectsOf(world);
      await prisma.project.updateMany({
        where: { id: { in: Object.values(projects) } },
        data: { path: null },
      });
      return { own: [], others: [projects.teammate, projects.stranger] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/projects/source', body: { source: 'folder' } }),
  }),
  idDoor({
    door: 'GET /api/tenants/:tenantId/projects/:id/branches',
    arrange: async (world) => {
      await withBitbucket(world);
      world.app.vendors.answer(/\/refs\/branches/, pageSchema(branchRefSchema), {
        values: [{ name: 'main', target: { date: '2026-11-01T09:00:00Z' } }],
      });
      // Each branch with the open pull request it is the source of (D136).
      world.app.vendors.answer(/\/pullrequests\?state=OPEN/, pageSchema(pullRequestSchema), {
        values: [],
      });
      const projects = await projectsOf(world);
      return {
        own: { id: projects.developer },
        stranger: { id: projects.stranger },
        teammate: { id: projects.teammate },
      };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/projects/${id}/branches?query=ma` }),
  }),
  idDoor({
    door: 'PATCH /api/tenants/:tenantId/projects/:id',
    arrange: async (world) => {
      const projects = await projectsOf(world);
      return {
        own: { id: projects.developer },
        stranger: { id: projects.stranger },
        teammate: { id: projects.teammate },
      };
    },
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/projects/${id}`,
      body: { enabled: true, chosenBaseBranch: 'develop', followComments: true },
    }),
  }),
  connectorCase('tickets', 'jira'),
  connectorCase('documentation', 'atlassian'),
  connectorCase('logs', 'datadog'),
  idDoor({
    door: 'POST /api/tenants/:tenantId/projects/:id/triage',
    arrange: async (world) => {
      const projects = await ofEachParty((party) => triageableOf(world, world.tenants[party]));
      return {
        own: { id: projects.developer },
        stranger: { id: projects.stranger },
        teammate: { id: projects.teammate },
      };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/projects/${id}/triage` }),
  }),
  // Last: the member's Runner stays connected until the service closes.
  ownDoor({
    door: 'POST /api/tenants/:tenantId/projects/scan',
    arrange: async (world) => {
      await sourceOf(world, world.tenants.developer, 'folder', '/repos');
      await connectRunner(world);
      return { own: [], others: [] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/projects/scan' }),
  }),
]);
