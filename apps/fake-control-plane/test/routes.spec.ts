import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { z } from 'zod';
import { ANSWERS } from '@tillerly/contracts/answers.constants';
import { errorAnswerSchema } from '@tillerly/contracts/common/common.validators';
import { serviceHealthViewSchema } from '@tillerly/contracts/health/health.validators';
import { queuedRunViewSchema } from '@tillerly/contracts/runs/runs.validators';
import { notificationMutesSchema } from '@tillerly/runner/protocol/notifications/notifications.validators';
import {
  pairingClaimAnswerSchema,
  pairingRequestAnswerSchema,
} from '@tillerly/runner/protocol/runners/runners.validators';
import { runnerConfigurationSchema } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.validators';
import { startFakeControlPlane } from '../src/fake-control-plane';
import type { FakeControlPlane } from '../src/fake-control-plane.interface';
import { jsonRpcAnswerSchema } from '../src/mcp/mcp.validators';
import { EXAMPLE_MACHINE, EXAMPLE_PERSON } from '../src/world/world.constants';
import { PEOPLE_EXAMPLES } from './examples/people.examples';
import { PLANS_EXAMPLES } from './examples/plans.examples';
import { PROJECTS_EXAMPLES } from './examples/projects.examples';
import { LAST_EXAMPLES, wireExamples } from './examples/wire.examples';
import { FakeClient } from './support/fake-client';
import { CONTROL_ROUTES } from './support/inventory.constants';
import type { HeardEvent, RouteExample } from './support/support.interface';

// Every route of the fake called, in an order a fresh world takes, and its answer parsed (D172): a row
// of ANSWERS by its schema, a refusal by the refusal's — the fake parses its own answers before they
// leave, and this reads them again as the dashboard would.
//
// Every route is called by its example on a fresh world, a person signed in and their Runner
// listening, its status and its answer parsed again by its schema — `ANSWERS`', the protocol's, the
// refusal's, JSON-RPC's for the relay —; and every route has an example.
const STREAMS = new Set(['GET /api/runner/events', 'GET /api/runner/notifications']);
const REFUSED_FROM = 400;
// The JSON of the routes outside the table, by their contract's or the protocol's schema; the /mcp
// relay answers JSON-RPC, its refusals too.
const RELAY = new Set(['POST /mcp', 'GET /mcp', 'DELETE /mcp']);
const answers: ReadonlyMap<string, z.ZodType> = new Map(
  Object.entries<z.ZodType>(ANSWERS).concat([
    ['POST /api/runner/pairings', pairingRequestAnswerSchema],
    ['POST /api/runner/pairings/claim', pairingClaimAnswerSchema],
    ['GET /api/runner/configuration', runnerConfigurationSchema],
    ['GET /api/runner/notification-mutes', notificationMutesSchema],
    ['PUT /api/runner/notification-mutes', notificationMutesSchema],
    ['GET /api/health', serviceHealthViewSchema],
  ]),
);

let fake: FakeControlPlane;
let client: FakeClient;
const listening = new AbortController();
const heard: HeardEvent[] = [];
let runId = '';

beforeAll(async () => {
  fake = await startFakeControlPlane(0);
  client = new FakeClient(`http://127.0.0.1:${fake.port}`);
  await client.signIn(EXAMPLE_PERSON);
  await client.pairRunner(EXAMPLE_MACHINE);
  await client.listen('/api/runner/events', heard, listening.signal);
  const job = await client.send('POST', '/_control/jobs', {}, 'anyone');
  runId = queuedRunViewSchema.parse(await job.json()).id;
});

afterAll(async () => {
  listening.abort();
  await fake.close();
});

const examples = (): RouteExample[] =>
  PEOPLE_EXAMPLES.concat(PROJECTS_EXAMPLES, PLANS_EXAMPLES, wireExamples(runId), LAST_EXAMPLES);

// What an answer's body is read by: its row's schema, a refusal's, or nothing for no body.
const misreadOf = (example: RouteExample, status: number, body: object | null): string | null => {
  const refusal = RELAY.has(example.door) ? jsonRpcAnswerSchema : errorAnswerSchema;
  const schema = status >= REFUSED_FROM ? refusal : answers.get(example.door);
  if (body === null || schema === undefined) return null;
  const parsed = schema.safeParse(body);
  return parsed.success ? null : z.prettifyError(parsed.error);
};

describe('every route of the fake, called', () => {
  test('Given a fresh world, a person signed in and their Runner listening, when every example is called in turn, then each answers its status and its answer parses by its schema', async () => {
    const failures: string[] = [];
    for (const example of examples()) {
      if (STREAMS.has(example.door)) {
        const status = await client.open(example);
        if (status !== example.status) failures.push(`${example.door}: ${status}`);
        continue;
      }
      const met = await client.call(example);
      const misread = misreadOf(example, met.status, met.body);
      if (met.status !== example.status || misread !== null) {
        failures.push(
          `${example.door} ${example.path}: ${met.status}, expected ${example.status} ${misread ?? JSON.stringify(met.body)}`,
        );
      }
    }
    expect(failures).toEqual([]);
  });

  test('Given the examples, then every route of the fake but its control is called by one', () => {
    const called = new Set(examples().map((example) => example.door));
    const uncalled = fake.routes
      .map((route) => route.door)
      .filter((door) => !called.has(door) && !CONTROL_ROUTES.includes(door));
    expect(uncalled).toEqual([]);
  });
});
