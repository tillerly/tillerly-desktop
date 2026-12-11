import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { ErrorSignatureMapper } from '../../src/error-signatures/error-signature.mapper';
import { SignatureNotClaimed } from '../../src/error-signatures/error-signatures.errors';
import type { ClaimScope } from '../../src/error-signatures/error-signatures.interface';
import type { ErrorSignature } from '../../src/error-signatures/error-signatures.types';
import { errorSignatureSchema } from '../../src/error-signatures/error-signatures.validators';
import { ErrorSignaturesService } from '../../src/error-signatures/error-signatures.service';
import { PrismaErrorSignatureRepository } from '../../src/error-signatures/prisma/prisma-error-signature.repository';
import { SignatureClaimUtils } from '../../src/error-signatures/utils/signature-claim.utils';
import { WORKFLOW_SERVER_INFO } from '../../src/mcp/mcp.constants';
import { TriageTools } from '../../src/mcp/tools/triage.tools';
import { RunProjectUtils } from '../../src/mcp/utils/run-project.utils';
import { ToolResultUtils } from '../../src/mcp/utils/tool-result.utils';
import type { ProjectRecord } from '../../src/projects/projects.interface';
import type { ProjectsService } from '../../src/projects/projects.service';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import type { HumanActionsService } from '../../src/work/human-actions/human-actions.service';
import { addMember, developer, migratedDatabase, type TestDatabase } from './database';
import type { TicketTrackersService } from '../../src/connectors/trackers/ticket-trackers.service';

// A triage claims an error before it files its bug (D18, D107): one claim per organization and
// repository, whichever member's project the triage ran on, held by PostgreSQL.

const REPOSITORY = 'acme/payments';
const scope: ClaimScope = {
  tenantId: developer.tenantId,
  codeHost: 'bitbucket',
  codeHostRepo: REPOSITORY,
};
const timeout: ErrorSignature = {
  errorType: 'TimeoutError',
  file: 'src/client.ts',
  function: 'charge',
};

let db: TestDatabase;
let signatures: ErrorSignaturesService;
let triageId: string;
let lucia: OwnerRef;
const projectOf = new Map<string, string>();
let signatureCount = 0;

// A signature no other test claimed.
const freshSignature = (): ErrorSignature => {
  signatureCount += 1;
  return { issueId: `issue-${signatureCount}` };
};

// A triage of the member's project of the repository, as it is now; the project of each member is
// their own (D48), so two members' triages run at once.
const triageOf = async (
  owner: OwnerRef,
  status: 'queued' | 'running' | 'succeeded' | 'failed' = 'running',
): Promise<string> => {
  const run = await db.prisma.run.create({
    data: {
      ...owner,
      actorId: triageId,
      slot: 1,
      projectId: projectOf.get(owner.memberId),
      trigger: 'schedule',
      status,
    },
    select: { id: true },
  });
  return run.id;
};

// The run ends, as its result does.
const endRun = (runId: string, status: 'succeeded' | 'failed') =>
  db.prisma.run.update({ where: { id: runId }, data: { status } });

const claim = (runId: string, signature: ErrorSignature, supersedes: string | null = null) =>
  signatures.claim({ ...scope, runId, signature, supersedes });

const complete = (runId: string, signature: ErrorSignature, ticketKey: string) =>
  signatures.complete({ ...scope, runId, signature, ticketKey });

beforeAll(async () => {
  db = await migratedDatabase();
  signatures = new ErrorSignaturesService(
    new PrismaErrorSignatureRepository(
      db.prisma,
      new ErrorSignatureMapper(),
      new PrismaErrorsUtils(),
      new OptionalUtils(),
    ),
    new SignatureClaimUtils(),
  );
  ({ id: triageId } = await db.prisma.actor.create({
    data: { type: 'triage', name: 'Triage', description: '' },
    select: { id: true },
  }));
  lucia = { ...developer, memberId: await addMember(db.prisma, 'claims-lucia') };
  for (const owner of [developer, lucia]) {
    const project = await db.prisma.project.create({
      data: { ...owner, name: 'payments', codeHost: 'bitbucket', codeHostRepo: REPOSITORY },
      select: { id: true },
    });
    projectOf.set(owner.memberId, project.id);
  }
}, 60_000);

// One triage at a time per project: every test starts with none at work.
afterEach(async () => {
  await db.prisma.run.updateMany({
    where: { status: { in: ['queued', 'running'] } },
    data: { status: 'succeeded' },
  });
});

afterAll(() => db.close());

describe("A triage's claim of an error's signature, on a migrated PostgreSQL database", () => {
  test("Given two members' triages of one repository claiming one error at once, when both ask, then one claims it and the other is told another triage is filing it", async () => {
    const [mine, hers] = [await triageOf(developer), await triageOf(lucia)];
    const signature = freshSignature();

    const outcomes = await Promise.allSettled([claim(mine, signature), claim(hers, signature)]);

    expect(outcomes.map((outcome) => outcome.status)).toEqual(['fulfilled', 'fulfilled']);
    const answers = outcomes.flatMap((outcome) =>
      outcome.status === 'fulfilled' ? [outcome.value] : [],
    );
    expect(answers.filter((answer) => answer.claimed)).toHaveLength(1);
    expect(answers.filter((answer) => !answer.claimed)).toEqual([
      { claimed: false, ticketKey: null },
    ]);
  });

  test('Given an error claimed by a triage, when the same triage claims it again, then it still holds it', async () => {
    const run = await triageOf(developer);
    const signature = freshSignature();
    await claim(run, signature);

    expect(await claim(run, signature)).toEqual({ claimed: true, ticketKey: null });
  });

  test('Given an error claimed by a triage that filed nothing, when another claims it while the first still runs, then it is refused; once the first failed, it is taken', async () => {
    const [first, next] = [await triageOf(developer), await triageOf(lucia)];
    const signature = freshSignature();
    await claim(first, signature);

    expect(await claim(next, signature)).toEqual({ claimed: false, ticketKey: null });
    await endRun(first, 'failed');
    expect(await claim(next, signature)).toEqual({ claimed: true, ticketKey: null });
  });

  test('Given an error claimed by a triage whose run is gone, when another claims it, then it is taken', async () => {
    const [gone, next] = [await triageOf(developer), await triageOf(lucia)];
    const signature = freshSignature();
    await claim(gone, signature);
    await db.prisma.run.delete({ where: { id: gone } });

    expect(await claim(next, signature)).toEqual({ claimed: true, ticketKey: null });
  });

  test('Given an error claimed by a triage still queued, when another claims it, then it is refused: a queued triage is at work too', async () => {
    const [queued, next] = [await triageOf(developer, 'queued'), await triageOf(lucia)];
    const signature = freshSignature();
    await claim(queued, signature);

    expect(await claim(next, signature)).toEqual({ claimed: false, ticketKey: null });
  });

  test('Given an error whose bug was filed, when another triage claims it after the first ended, then it is refused with the bug: an ended triage keeps the claim of the bug it filed', async () => {
    const [first, next] = [await triageOf(developer), await triageOf(lucia)];
    const signature = freshSignature();
    await claim(first, signature);
    await complete(first, signature, 'ACME-1');
    await endRun(first, 'succeeded');

    expect(await claim(next, signature)).toEqual({ claimed: false, ticketKey: 'ACME-1' });
  });

  test('Given an error whose bug was closed, when a triage claims it superseding another bug, then it is refused; superseding its bug, it is claimed', async () => {
    const first = await triageOf(developer);
    const signature = freshSignature();
    await claim(first, signature);
    await complete(first, signature, 'ACME-2');
    await endRun(first, 'succeeded');
    const next = await triageOf(lucia);

    expect(await claim(next, signature, 'ACME-99')).toEqual({
      claimed: false,
      ticketKey: 'ACME-2',
    });
    expect(await claim(next, signature, 'ACME-2')).toEqual({ claimed: true, ticketKey: null });
  });

  test('Given a regression two triages see at once, when both supersede its closed bug, then one claims it', async () => {
    const first = await triageOf(developer);
    const signature = freshSignature();
    await claim(first, signature);
    await complete(first, signature, 'ACME-3');
    await endRun(first, 'succeeded');
    const [mine, hers] = [await triageOf(developer), await triageOf(lucia)];

    const answers = await Promise.all([
      claim(mine, signature, 'ACME-3'),
      claim(hers, signature, 'ACME-3'),
    ]);

    expect(answers.filter((answer) => answer.claimed)).toHaveLength(1);
  });

  test('Given the same frame written in two ways, when two triages claim it, then it is one signature', async () => {
    const [mine, hers] = [await triageOf(developer), await triageOf(lucia)];
    await claim(mine, timeout);

    // As the tool parses it: trimmed by the schema, its path read by the key.
    const respelled = errorSignatureSchema.parse({ ...timeout, file: './src/client.ts ' });

    expect(await claim(hers, respelled)).toEqual({
      claimed: false,
      ticketKey: null,
    });
  });

  test('Given an error claimed by one triage, when another reports a bug for it, then it is refused: it must claim it first', async () => {
    const [holder, other] = [await triageOf(developer), await triageOf(lucia)];
    const signature = freshSignature();
    await claim(holder, signature);

    await expect(complete(other, signature, 'ACME-4')).rejects.toBeInstanceOf(SignatureNotClaimed);
  });

  test('Given a bug reported for a claim, when it is reported again with its key, then it is taken again', async () => {
    const run = await triageOf(developer);
    const signature = freshSignature();
    await claim(run, signature);
    await complete(run, signature, 'ACME-5');

    await expect(complete(run, signature, 'ACME-5')).resolves.toBeUndefined();
  });
});

describe("The triage's workflow tools, through an MCP client", () => {
  test('Given a triage, when it claims an error and reports its bug through its tools, then another triage of the repository is refused with that bug', async () => {
    const project = (owner: OwnerRef): ProjectRecord => ({
      id: projectOf.get(owner.memberId) ?? '',
      memberId: owner.memberId,
      name: 'payments',
      path: null,
      remoteUrl: null,
      codeHost: 'bitbucket',
      codeHostRepo: REPOSITORY,
      baseBranch: null,
      detectedBaseBranch: null,
      chosenBaseBranch: null,
      enabled: true,
      present: true,
      connectors: {} as ProjectRecord['connectors'],
    });
    const tools = new TriageTools(
      signatures,
      { add: () => Promise.resolve({ created: true }) } as unknown as HumanActionsService,
      new RunProjectUtils(
        {
          findRecord: (owner: OwnerRef) => Promise.resolve(project(owner)),
        } as unknown as ProjectsService,
        {} as unknown as TicketTrackersService,
      ),
      new ToolResultUtils(new ErrorUtils()),
    );
    const clientOf = async (owner: OwnerRef, runId: string): Promise<Client> => {
      const server = new McpServer(WORKFLOW_SERVER_INFO);
      tools.register(server, {
        runId,
        owner,
        projectId: projectOf.get(owner.memberId) ?? '',
        planId: null,
        actorType: 'triage',
        slot: 1,
        resolverCount: 1,
      });
      const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
      await server.connect(serverSide);
      const client = new Client({ name: 'triage', version: '1.0.0' });
      await client.connect(clientSide);
      return client;
    };
    const textOf = (result: Awaited<ReturnType<Client['callTool']>>): string =>
      (result.content as { text: string }[])[0].text;
    const signature = { issueId: 'tool-issue' };
    const [mine, hers] = [await triageOf(developer), await triageOf(lucia)];
    const [myClient, herClient] = [await clientOf(developer, mine), await clientOf(lucia, hers)];

    const claimed = await myClient.callTool({
      name: 'claim_error_signature',
      arguments: { signature },
    });
    const reported = await myClient.callTool({
      name: 'report_created_ticket',
      arguments: { ticketKey: 'ACME-10', title: 'TimeoutError in charge', signature },
    });
    const refused = await herClient.callTool({
      name: 'claim_error_signature',
      arguments: { signature },
    });

    expect(JSON.parse(textOf(claimed))).toEqual({ claimed: true, ticketKey: null });
    expect(JSON.parse(textOf(reported))).toEqual({ recorded: true });
    expect(JSON.parse(textOf(refused))).toEqual({ claimed: false, ticketKey: 'ACME-10' });
  });
});
