import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../../src/prisma/prisma.service';
import type { Person } from './tenants';

// The rows a door is tried on, written directly for one person, as an agent's session or a scan
// leaves them: the doors that make them (a scan, an import, a session) are tried on their own. Each
// call makes a new row, so that a door changing or deleting one leaves the next case its own.

const unique = (prefix: string): string => `${prefix}-${randomUUID().slice(0, 8)}`;

const ownerOf = (person: Person) => ({
  tenantId: person.tenantId,
  ownerId: person.memberId,
});

const memberOf = (person: Person) => ({
  tenantId: person.tenantId,
  memberId: person.memberId,
});

// The rows a door of the isolation audit is tried on, written directly for one person — a project,
// a plan, a session, a ticket, a human action, a Builder ticket, a Policy's rule, a Permission
// request —, a new row at each call, so that a door changing or deleting one leaves the next case
// its own.
//
// A project of the person's, a repository of the code host.
export const projectOf = async (prisma: PrismaService, person: Person): Promise<string> => {
  const name = unique('repo');
  const { id } = await prisma.project.create({
    data: {
      ...memberOf(person),
      name,
      path: `/repos/${name}`,
      remoteUrl: `git@bitbucket.org:acme/${name}.git`,
      codeHost: 'bitbucket',
      codeHostRepo: `acme/${name}`,
    },
    select: { id: true },
  });
  return id;
};

// A draft plan of the person's.
export const planOf = async (prisma: PrismaService, person: Person): Promise<string> => {
  const { id } = await prisma.plan.create({
    data: { ...ownerOf(person), title: unique('plan') },
    select: { id: true },
  });
  return id;
};

export interface RunRow {
  actorType: 'triage' | 'resolver' | 'planner' | 'publisher';
  status?: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
  projectId?: string;
  planId?: string;
  // A running one's: the hash of its run token, as its dispatch writes it.
  runTokenHash?: string;
  // A finished one's: when it ended, and the harness it ran on.
  finishedAt?: Date;
  harnessKey?: string;
}

// A session of the person's, finished unless told otherwise: a queued one is the dispatcher's, a
// running one started now.
export const runOf = async (
  prisma: PrismaService,
  person: Person,
  {
    actorType,
    status = 'succeeded',
    projectId,
    planId,
    runTokenHash,
    finishedAt,
    harnessKey,
  }: RunRow,
): Promise<string> => {
  const actor = await prisma.actor.findUniqueOrThrow({
    where: { type: actorType },
    select: { id: true },
  });
  const { id } = await prisma.run.create({
    data: {
      tenantId: person.tenantId,
      memberId: person.memberId,
      actorId: actor.id,
      slot: 1,
      trigger: 'manual',
      status,
      projectId,
      planId,
      runTokenHash,
      harnessKey,
      startedAt: status === 'running' ? new Date() : finishedAt,
      finishedAt,
    },
    select: { id: true },
  });
  return id;
};

// A tool the harness denied a session of the person's, as its result reports it.
export const deniedToolOf = async (
  prisma: PrismaService,
  runId: string,
  tool: string,
): Promise<void> => {
  await prisma.runPermissionDenial.create({ data: { runId, position: 0, tool } });
};

// A host on the loopback the Runner's proxy refused a session of the person's.
export const refusedHostOf = async (
  prisma: PrismaService,
  runId: string,
  host: string,
  port: number,
): Promise<void> => {
  const at = new Date();
  await prisma.runHost.create({
    data: { runId, host, port, connections: 1, firstAt: at, lastAt: at, refused: 'loopback' },
  });
};

// A tracker ticket a resolver of the person's claimed on their project.
export const ticketOf = async (
  prisma: PrismaService,
  person: Person,
  projectId: string,
): Promise<string> => {
  const { id } = await prisma.ticket.create({
    data: {
      ...ownerOf(person),
      projectId,
      key: unique('ACME').toUpperCase(),
      slot: 1,
      status: 'in_progress',
    },
    select: { id: true },
  });
  return id;
};

// A human action waiting for the person, on their project.
export const humanActionOf = async (
  prisma: PrismaService,
  person: Person,
  projectId: string,
): Promise<string> => {
  const { id } = await prisma.humanAction.create({
    data: { ...memberOf(person), projectId, message: unique('Open the pull request') },
    select: { id: true },
  });
  return id;
};

// A Builder ticket the person started on their project.
export const builderTicketOf = async (
  prisma: PrismaService,
  person: Person,
  projectId: string,
): Promise<string> => {
  const { id } = await prisma.builderTicket.create({
    data: {
      ...ownerOf(person),
      projectId,
      key: unique('ACME').toUpperCase(),
      summary: unique('A ticket to build'),
    },
    select: { id: true },
  });
  return id;
};

// An enabled project of the person's, a repository of the code host: one a plan can name.
export const enabledProjectOf = async (
  prisma: PrismaService,
  person: Person,
  codeHostRepo = `acme/${unique('repo')}`,
): Promise<string> => {
  const name = codeHostRepo.split('/')[1] ?? codeHostRepo;
  const { id } = await prisma.project.create({
    data: {
      tenantId: person.tenantId,
      memberId: person.memberId,
      name,
      remoteUrl: `git@bitbucket.org:${codeHostRepo}.git`,
      codeHost: 'bitbucket',
      codeHostRepo,
      enabled: true,
    },
    select: { id: true },
  });
  return id;
};

// What one person's plan holds, by id: its repository, T1, an ADR, a domain term, an open question.
export interface PlanRows {
  planId: string;
  projectId: string;
  codeHostRepo: string;
  // Another enabled project of the person's, in no plan: one a change of the plan can add.
  spareProjectId: string;
  ticketId: string;
  adrId: string;
  termId: string;
  questionId: string;
}

export interface PlanShape {
  // T1 already on the tracker: implementing it is possible.
  published?: boolean;
  // An ADR and a domain term to publish, which need a Documentation: none for a plan to publish.
  documentation?: boolean;
}

// A plan of the person's on an enabled repository of theirs, with T1, and an ADR, a domain term and
// an open question of the planner unless told otherwise.
export const planRowsOf = async (
  prisma: PrismaService,
  person: Person,
  { published = false, documentation = true }: PlanShape = {},
): Promise<PlanRows> => {
  const codeHostRepo = `acme/${unique('repo')}`;
  const projectId = await enabledProjectOf(prisma, person, codeHostRepo);
  const at = new Date();
  const plan = await prisma.plan.create({
    data: {
      tenantId: person.tenantId,
      ownerId: person.memberId,
      title: unique('A plan of the audit'),
      status: published ? 'published' : 'draft',
      publishedAt: published ? at : null,
      createEpic: false,
      projects: { create: { projectId } },
      tickets: {
        create: {
          projectId,
          position: 1,
          type: 'task',
          title: unique('T1 of the audit'),
          impactedService: 'api',
          storyPoints: 3,
          description: 'What T1 changes',
          ticketKey: published ? unique('ACME').toUpperCase() : null,
          publishedAt: published ? at : null,
        },
      },
      adrs: documentation
        ? {
            create: {
              title: unique('An ADR of the audit'),
              body: 'What was decided',
              tags: {
                create: [
                  { position: 0, tag: 'audit' },
                  { position: 1, tag: 'isolation' },
                ],
              },
            },
          }
        : undefined,
      domainTerms: documentation
        ? { create: { term: unique('Term'), definition: 'What it means' } }
        : undefined,
      questions: {
        create: { question: 'Which one?', recommendation: 'This one', why: 'It is simpler' },
      },
    },
    select: {
      id: true,
      tickets: { select: { id: true } },
      adrs: { select: { id: true } },
      domainTerms: { select: { id: true } },
      questions: { select: { id: true } },
    },
  });
  return {
    planId: plan.id,
    projectId,
    codeHostRepo,
    spareProjectId: await enabledProjectOf(prisma, person),
    ticketId: plan.tickets[0]?.id ?? '',
    adrId: plan.adrs[0]?.id ?? '',
    termId: plan.domainTerms[0]?.id ?? '',
    questionId: plan.questions[0]?.id ?? '',
  };
};

// What a Permission request asks, and the session of the person's that asks it.
export interface PermissionRequestRow {
  runId: string;
  target: string;
}

// A Permission request of a running session of the person's (D154), pending, as their Runner's post
// leaves it: its id, the Runner's uuid.
export const permissionRequestOf = async (
  prisma: PrismaService,
  person: Person,
  { runId, target }: PermissionRequestRow,
): Promise<string> => {
  const { id } = await prisma.permissionRequest.create({
    data: {
      id: randomUUID(),
      tenantId: person.tenantId,
      memberId: person.memberId,
      runId,
      kind: 'command',
      target,
      detail: null,
    },
    select: { id: true },
  });
  return id;
};
