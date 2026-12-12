import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { myRunnerViewSchema } from '@tillerly/contracts/runners/runners.validators';
import { queuedRunViewSchema } from '@tillerly/contracts/runs/runs.validators';
import {
  runDetailViewSchema,
  runLogViewsSchema,
} from '@tillerly/contracts/runs/views/views.validators';
import { startFakeControlPlane } from '../src/fake-control-plane';
import type { FakeControlPlane } from '../src/fake-control-plane.interface';
import { ACME_IDS, EXAMPLE_MACHINE, EXAMPLE_PERSON } from '../src/world/world.constants';
import { FakeClient } from './support/fake-client';
import { ACME_API } from './support/support.constants';
import { startRealRunner } from './support/real-runner';
import type { RealRunner } from './support/support.interface';

// A real Runner on the fake (D172): the Runner's own classes, in this process, over its script
// harness — paired by the dashboard's approval of the code it printed, given a job
// by /_control/jobs, its harness run, its log and its result shown on the run's page.
//
// The Runner's own classes are built in the test's process as `RunnerModule` builds them
// (`support/real-runner.ts`, as the API's `runner-link.spec.ts` does), started with the fake's URL;
// the code it printed approved as the dashboard approves it; a planner's job asked by
// `/_control/jobs` on the script harness; the run's page `succeeded`, its summary and its log's
// stderr line.
const WAIT_MS = 15_000;
// The Runner's tests' harness: a Node script, its lines read as the script adapter reads them.
const SCRIPT = "console.log('init'); console.error('a warning'); console.log('result')";
const SCRIPT_HARNESS = 'script';

let fake: FakeControlPlane;
let client: FakeClient;
let dataDir = '';
let runner: RealRunner | null = null;

const eventually = async (holds: () => Promise<boolean>): Promise<void> => {
  const deadline = Date.now() + WAIT_MS;
  while (!(await holds()) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  expect(await holds()).toBe(true);
};

const read = async (path: string): Promise<unknown> =>
  (await client.send('GET', path, undefined, 'person')).json();

beforeEach(async () => {
  // The Runner's lines are its terminal's: not this test's output.
  Logger.overrideLogger(false);
  fake = await startFakeControlPlane(0);
  client = new FakeClient(`http://127.0.0.1:${fake.port}`);
  dataDir = await mkdtemp(join(tmpdir(), 'tillerly-fake-runner-'));
  await client.signIn(EXAMPLE_PERSON);
});

afterEach(async () => {
  await runner?.stop();
  runner = null;
  await fake.close();
  await rm(dataDir, { recursive: true, force: true });
});

describe('a real Runner on the fake control plane', () => {
  test("Given a Runner started with the fake's URL, when the person approves the code it printed and a job is asked, then it runs the job and the run's page shows its log and its result", async () => {
    const started = startRealRunner(client.base, EXAMPLE_MACHINE, dataDir, SCRIPT);
    runner = started;
    await eventually(async () => (await started.printedCode()) !== null);
    const approved = await client.send(
      'PUT',
      '/api/runners/mine',
      { code: await started.printedCode() },
      'person',
    );
    expect(approved.status).toBe(200);
    await eventually(
      async () => myRunnerViewSchema.parse(await read('/api/runners/mine')).runner?.online === true,
    );

    const asked = await client.send(
      'POST',
      '/_control/jobs',
      {
        actorType: 'planner',
        projectId: null,
        planId: ACME_IDS.checkoutPlan,
        harnessKey: SCRIPT_HARNESS,
      },
      'anyone',
    );
    const runId = queuedRunViewSchema.parse(await asked.json()).id;

    await eventually(
      async () =>
        runDetailViewSchema.parse(await read(`${ACME_API}/runs/${runId}`)).status === 'succeeded',
    );
    const run = runDetailViewSchema.parse(await read(`${ACME_API}/runs/${runId}`));
    const logs = runLogViewsSchema.parse(await read(`${ACME_API}/runs/${runId}/logs`));
    expect([run.summary, run.error, run.startedAt === null]).toEqual(['done', null, false]);
    expect(logs.map((line) => [line.kind, line.message])).toContainEqual(['stderr', 'a warning']);
  });
});
