// Waits until the API listens on 127.0.0.1:<TILLERLY_PORT>, then exits: the Runner's dev, the
// repository's Runner started by hand beside npm run dev (which builds and watches it, and starts no
// Runner), runs node dist/runner/main.js after it, so that its first request finds the API. The
// Runner is not watched: once loaded, a restart of the API does not touch it.
import { connect } from 'node:net';

const port = Number(process.env.TILLERLY_PORT ?? 4100);
const POLL_MS = 200;

const listens = () =>
  new Promise((resolve) => {
    const socket = connect({ host: '127.0.0.1', port });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });

console.log(`Waiting for the API on 127.0.0.1:${port} to start the Runner…`);
while (!(await listens())) {
  await new Promise((resolve) => setTimeout(resolve, POLL_MS));
}
