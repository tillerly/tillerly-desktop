import { request } from 'node:http';
import { updateRequiredAnswerSchema } from '@tillerly/runner/protocol/desktop/desktop.validators';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { startFakeControlPlane } from '../src/fake-control-plane';
import type { FakeControlPlane } from '../src/fake-control-plane.interface';
import type { MetAnswer } from './support/support.interface';

// The fake's minimum version of Tillerly Desktop: none at its start, set by a test through its
// control, under which a Tillerly Desktop is refused 426 UPDATE_REQUIRED as the API refuses it (D173).
let fake: FakeControlPlane;

// A request on 127.0.0.1, with a Tillerly-Client or none, and a JSON body or none: JSON said always,
// as the fake's local access asks of a POST.
const sent = (
  method: string,
  path: string,
  client: string | null,
  body: object | null,
): Promise<MetAnswer> =>
  new Promise((resolve, reject) => {
    const headers = Object.fromEntries(
      [['Content-Type', 'application/json']].concat(
        client === null ? [] : [['Tillerly-Client', client]],
      ),
    );
    const asked = request(
      { host: '127.0.0.1', port: fake.port, path, method, headers },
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
    asked.end(body === null ? undefined : JSON.stringify(body));
  });

const minimum = (value: string | null): Promise<MetAnswer> =>
  sent('POST', '/_control/desktop-minimum', null, { minimum: value });

beforeAll(async () => {
  fake = await startFakeControlPlane(0);
});

beforeEach(async () => {
  await sent('POST', '/_control/reset', null, null);
});

afterAll(() => fake.close());

describe('The fake’s minimum version of Tillerly Desktop', () => {
  test('Given no minimum set, when an old Tillerly Desktop asks, then it is not refused for its version', async () => {
    expect((await sent('GET', '/api/me', 'desktop/0.1.0', null)).status).not.toBe(426);
  });

  test('Given a minimum set, when an older Tillerly Desktop asks anything, then it is refused 426 UPDATE_REQUIRED with the minimum, as the API refuses it', async () => {
    expect((await minimum('0.9.0')).status).toBe(204);

    const answer = await sent('GET', '/api/me', 'desktop/0.5.1', null);

    expect(answer.status).toBe(426);
    expect(updateRequiredAnswerSchema.parse(answer.body)).toEqual({
      code: 'UPDATE_REQUIRED',
      message: 'Tillerly Desktop 0.5.1 is no longer supported: update it to 0.9.0 or newer',
      version: '0.5.1',
      minimum: '0.9.0',
    });
  });

  test('Given a minimum set, when the minimum itself or a browser asks, then neither is refused for its version, and a reset forgets the minimum', async () => {
    await minimum('0.9.0');

    expect((await sent('GET', '/api/me', 'desktop/0.9.0', null)).status).not.toBe(426);
    expect((await sent('GET', '/api/me', null, null)).status).not.toBe(426);

    await sent('POST', '/_control/reset', null, null);
    expect((await sent('GET', '/api/me', 'desktop/0.5.1', null)).status).not.toBe(426);
  });
});
