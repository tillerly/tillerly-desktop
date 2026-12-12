import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { FEED_LATEST } from '../e2e.constants';
import type { RunningFeed } from './e2e.interface';

// A feed of Tillerly Desktop's updates, as electron-updater's generic provider reads it (D181):
// latest-mac.yml and latest-linux.yml naming one version, newer than the application, so it
// offers to download it. Its file is never served: a spec stops at the offer.
const FEED_YAML = [
  `version: ${FEED_LATEST}`,
  'files:',
  `  - url: Tillerly-${FEED_LATEST}.zip`,
  '    sha512: bm90LWEtcmVhbC1maWxl',
  '    size: 1',
  `path: Tillerly-${FEED_LATEST}.zip`,
  'sha512: bm90LWEtcmVhbC1maWxl',
  "releaseDate: '2026-12-01T00:00:00.000Z'",
  '',
].join('\n');
const LOOPBACK = '127.0.0.1';
const OK = 200;

// A feed of Tillerly Desktop's updates naming one newer version, served on a free port of 127.0.0.1
// for a spec that stops at the offer (D181).
export const startFeed = (): Promise<RunningFeed> =>
  new Promise((resolveStarted) => {
    const server = createServer((_request, response) => {
      response.writeHead(OK, { 'Content-Type': 'text/yaml' });
      response.end(FEED_YAML);
    });
    server.listen(0, LOOPBACK, () => {
      const { port } = server.address() as AddressInfo;
      resolveStarted({
        url: `http://${LOOPBACK}:${port}`,
        stop: () => new Promise((resolveStopped) => server.close(() => resolveStopped())),
      });
    });
  });
