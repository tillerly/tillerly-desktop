import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';

// `ClaudeHarnessDescriptor.checkApiKey` (D216), through the official SDK against a server standing for
// Anthropic's API: a key it lists the models for is accepted; one it answers 401 or 403 is refused;
// another answer is said, and a server out of reach too — the key sent as the SDK sends it, a bearer
// token, and no other.
const ACCEPTED = 'sk-ant-accepted';
const FORBIDDEN = 'sk-ant-forbidden';
const BROKEN = 'sk-ant-broken';

const descriptor = new ClaudeHarnessDescriptor(new ClaudeServerNameUtils());
const asked: { path: string; key: string }[] = [];
let server: Server;
let url: string;

const STATUS_OF: Record<string, number> = { [ACCEPTED]: 200, [FORBIDDEN]: 403, [BROKEN]: 500 };

beforeAll(async () => {
  server = createServer((request, response) => {
    const key = (request.headers.authorization ?? '').replace(/^Bearer /, '');
    asked.push({ path: request.url ?? '', key });
    const status = STATUS_OF[key] ?? 401;
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(
      status === 200
        ? JSON.stringify({ data: [], has_more: false, first_id: null, last_id: null })
        : JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'no' } }),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

describe('The API key of Claude Code, asked of Anthropic (D216)', () => {
  test('Given a key Anthropic lists the models for, when it is checked, then it is accepted, asked of /v1/models with the key alone', async () => {
    expect(await descriptor.checkApiKey(ACCEPTED, url)).toEqual({
      ok: true,
      message: 'Anthropic accepted the API key',
    });
    expect(asked.at(-1)).toEqual({ path: '/v1/models?limit=1', key: ACCEPTED });
  });

  test.each([
    ['wrong or revoked', 'sk-ant-wrong', 401],
    ['of no right to list the models', FORBIDDEN, 403],
  ])(
    'Given a key %s, when it is checked, then it is refused with the status',
    async (_what, key, status) => {
      expect(await descriptor.checkApiKey(key, url)).toEqual({
        ok: false,
        message: `Anthropic refused the API key (${status}): check it, or make another on console.anthropic.com`,
      });
    },
  );

  test('Given Anthropic answering another error, when the key is checked, then the answer is said, the key not judged', async () => {
    expect(await descriptor.checkApiKey(BROKEN, url)).toEqual({
      ok: false,
      message: 'Anthropic answered 500: try again later',
    });
  });

  test('Given Anthropic out of reach, when the key is checked, then it says so', async () => {
    const verdict = await descriptor.checkApiKey(ACCEPTED, 'http://127.0.0.1:9');

    expect(verdict.ok).toBe(false);
    expect(verdict.message).toMatch(/^Anthropic could not be reached: /);
  });

  test('Given a key holding a line break, when it is checked, then it is said unsendable, never a fault', async () => {
    expect(await descriptor.checkApiKey('sk-ant-\nbroken', url)).toEqual({
      ok: false,
      message: 'The API key holds a character no request can carry: paste it again',
    });
  });
});
