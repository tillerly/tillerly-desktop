// `npm run fake`: the fake control plane on 127.0.0.1 (D172), the example person's sign-in printed.
import { parseArgs } from 'node:util';
import { startFakeControlPlane } from './fake-control-plane';
import { FAKE_PORT, FAKE_PORT_VARIABLE } from './fake-control-plane.constants';
import { EXAMPLE_PERSON } from './world/world.constants';

// npm run fake -w @tillerly/fake-control-plane [-- --port <port>]: the fake control plane on
// 127.0.0.1, on a port of its own (D172), the example person's email and password printed (what follows
// without a question). The dashboard reaches it with TILLERLY_PORT=<port> on its Vite; a Runner with
// --url http://127.0.0.1:<port>.
const { values } = parseArgs({ options: { port: { type: 'string' } } });
const port = Number(values.port ?? process.env[FAKE_PORT_VARIABLE] ?? FAKE_PORT);

startFakeControlPlane(port).then(
  (fake) => {
    console.log(`The fake control plane listens on http://127.0.0.1:${fake.port}`);
    console.log(`Sign in as ${EXAMPLE_PERSON.email}, password ${EXAMPLE_PERSON.password}`);
  },
  (error: unknown) => {
    console.error('The fake control plane could not start:', error);
    process.exit(1);
  },
);
