import { createServer, type Server } from 'node:net';
import { afterEach, describe, expect, test } from 'vitest';
import { PORTS, portsRefusalOf, takenPortsOf } from '../../../../scripts/e2e-ports.mjs';

// The end-to-end run refused while another holds the stack's ports (scripts/e2e-ports.mjs), before it
// empties the database and the folder of the one under way. The ports here are the system's choice,
// never the stack's: a run may be under way while these tests run.

const servers: Server[] = [];

// A program listening on `host`, on a port the system picks.
const listenOn = (host: string): Promise<number> =>
  new Promise((resolve, reject) => {
    const server = createServer();
    servers.push(server);
    server.once('error', reject);
    server.listen(0, host, () => {
      const address = server.address();
      resolve(typeof address === 'object' && address ? address.port : 0);
    });
  });

const close = (server: Server): Promise<void> =>
  new Promise((resolve) => {
    server.close(() => resolve());
  });

// A port nobody listens on: one the system gave, given back.
const freePort = async (): Promise<number> => {
  const port = await listenOn('127.0.0.1');
  await Promise.all(servers.splice(-1).map(close));
  return port;
};

describe("The end-to-end stack's ports", () => {
  afterEach(async () => {
    await Promise.all(servers.splice(0).map(close));
  });

  test.each(['127.0.0.1', '::1', '0.0.0.0'])(
    'Given a program listening on %s, when the ports are asked for, then its port alone is taken',
    async (host) => {
      const free = await freePort();
      const held = await listenOn(host);

      expect(await takenPortsOf([free, held])).toEqual([held]);
    },
  );

  test('Given nobody listening, when the ports are asked for, then none is taken', async () => {
    expect(await takenPortsOf([await freePort()])).toEqual([]);
  });

  test('Given ports taken, when a run asks, then it is refused, naming them, why and how to see who holds them', () => {
    const refusal = portsRefusalOf([PORTS.api, PORTS.vendors]);

    expect(refusal).toContain('taken on this machine, 4191, 4193.');
    expect(refusal).toContain('Another npm run e2e');
    expect(refusal).toContain('Nothing was touched');
    expect(refusal).toContain('lsof -nP -iTCP:4191,4193 -sTCP:LISTEN');
  });

  test('Given every port free, when a run asks, then it goes on', () => {
    expect(portsRefusalOf([])).toBeNull();
  });
});
