import { request } from 'node:http';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { runViewPageSchema } from '@tillerly/contracts/runs/views/views.validators';
import { startFakeControlPlane } from '../src/fake-control-plane';
import type { FakeControlPlane } from '../src/fake-control-plane.interface';
import { NOT_AN_EXAMPLE_PROJECT } from '../src/control/control.constants';
import { ACME_IDS, EXAMPLE_PERSON } from '../src/world/world.constants';
import { FakeClient } from './support/fake-client';
import { ACME_API } from './support/support.constants';
import type { MetAnswer } from './support/support.interface';

// The fake's local access policy, as the API's: a real Runner
// may be paired to it, and no page of the person's browser may make it start a session — neither a
// request another site made the browser send, nor one of a host name rebound to 127.0.0.1.
//
// A job asked cross-site refused `CROSS_SITE_REQUEST`, by a rebound host name `HOST_NOT_ALLOWED`,
// with no JSON type `JSON_REQUIRED`, none of them queued; the loopback's JSON admitted; a job of
// the control naming a project the example does not hold refused `NOT_AN_EXAMPLE_PROJECT`, nothing
// queued, an example's project and none taken — each watched failing with its rule taken out.
let fake: FakeControlPlane;
let client: FakeClient;

// A request as a browser or a rebound page would send it, with the headers it chooses (Host included).
const sent = (path: string, headers: Record<string, string>): Promise<MetAnswer> =>
  new Promise((resolve, reject) => {
    const asked = request(
      { host: '127.0.0.1', port: fake.port, path, method: 'POST', headers },
      (response) => {
        let text = '';
        response.on('data', (chunk: Buffer) => (text += chunk.toString('utf8')));
        response.on('end', () =>
          resolve({
            status: response.statusCode ?? 0,
            body: text === '' ? null : (JSON.parse(text) as object),
          }),
        );
      },
    );
    asked.on('error', reject);
    asked.end();
  });

const codeOf = (answer: MetAnswer): string => (answer.body as { code: string } | null)?.code ?? '';

beforeAll(async () => {
  fake = await startFakeControlPlane(0);
  client = new FakeClient(`http://127.0.0.1:${fake.port}`);
  await client.signIn(EXAMPLE_PERSON);
});

afterAll(() => fake.close());

describe("the fake's local access policy", () => {
  test('Given a page of another site, when it makes the browser ask a job, then it is refused CROSS_SITE_REQUEST', async () => {
    const answer = await sent('/_control/jobs', {
      Host: `127.0.0.1:${fake.port}`,
      'Sec-Fetch-Site': 'cross-site',
      'Content-Type': 'application/json',
    });
    expect([answer.status, codeOf(answer)]).toEqual([403, 'CROSS_SITE_REQUEST']);
  });

  test('Given a host name rebound to 127.0.0.1, when its page asks a job, then it is refused HOST_NOT_ALLOWED', async () => {
    const answer = await sent('/_control/jobs', {
      Host: `attacker.example.com:${fake.port}`,
      'Content-Type': 'application/json',
    });
    expect([answer.status, codeOf(answer)]).toEqual([403, 'HOST_NOT_ALLOWED']);
  });

  test('Given a write with no JSON type — the form a page sends without a preflight —, then it is refused JSON_REQUIRED', async () => {
    const answer = await sent('/_control/jobs', { Host: `localhost:${fake.port}` });
    expect([answer.status, codeOf(answer)]).toEqual([415, 'JSON_REQUIRED']);
  });

  test('Given the refused asks, then no session was queued; a request of the loopback with JSON is admitted', async () => {
    const queued = async (): Promise<number> =>
      runViewPageSchema.parse(
        await (
          await client.send('GET', `${ACME_API}/runs?status=queued`, undefined, 'person')
        ).json(),
      ).items.length;
    expect(await queued()).toBe(0);
    const admitted = await client.send('POST', '/_control/jobs', {}, 'anyone');
    expect(admitted.status).toBe(201);
    // The same query lists the one admitted: the refused ones were not queued elsewhere.
    expect(await queued()).toBe(1);
  });

  test("Given a job of the control naming a project the example does not hold — a repository of the person's own —, then it is refused NOT_AN_EXAMPLE_PROJECT and queues nothing; an example's project and none are taken", async () => {
    const before = runViewPageSchema.parse(
      await (await client.send('GET', `${ACME_API}/runs`, undefined, 'person')).json(),
    ).items.length;
    const refused = await client.send(
      'POST',
      '/_control/jobs',
      { projectId: 'victim-org/private-repo' },
      'anyone',
    );
    const after = runViewPageSchema.parse(
      await (await client.send('GET', `${ACME_API}/runs`, undefined, 'person')).json(),
    ).items.length;
    expect([refused.status, ((await refused.json()) as { code: string }).code]).toEqual([
      400,
      NOT_AN_EXAMPLE_PROJECT.code,
    ]);
    expect(after).toBe(before);
    const example = await client.send(
      'POST',
      '/_control/jobs',
      { projectId: ACME_IDS.ledger },
      'anyone',
    );
    const none = await client.send(
      'POST',
      '/_control/jobs',
      { actorType: 'planner', projectId: null, planId: ACME_IDS.checkoutPlan },
      'anyone',
    );
    expect([example.status, none.status]).toEqual([201, 201]);
  });
});
