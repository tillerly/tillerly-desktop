import { connect } from 'node:net';

// The ports of the end-to-end tests' stack, and who already answers on them. One stack at a time runs
// on a machine: a second run would empty the database and the folder of the one under way
// (e2e/stack/global-setup.ts) before it found its ports taken, so `npm run e2e` asks here first
// (check-e2e-ports.mjs).
//
// Never npm run dev's 4100, 5173 and 5174, so that both run at once (D131). The control panel's is
// behind the dashboard's, which forwards /admin to it (D178): a test opens it at the dashboard's
// origin, as a person does.
export const PORTS = { api: 4191, dashboard: 4192, vendors: 4193, admin: 4194 };

// Both addresses of this machine: Vite answers on `localhost`, which macOS reads as ::1 alone.
const LOOPBACKS = ['127.0.0.1', '::1'];

// A port of this machine answers at once; one that says nothing in this time is held by a program
// that no longer accepts, and is taken.
const ANSWER_MS = 1_000;

const isAnswered = (port, host) =>
  new Promise((resolve) => {
    const socket = connect({ port, host, timeout: ANSWER_MS });
    const end = (answered) => {
      socket.destroy();
      resolve(answered);
    };
    socket.once('connect', () => end(true));
    socket.once('timeout', () => end(true));
    socket.once('error', () => end(false));
  });

const isTaken = async (port) => {
  const answers = await Promise.all(LOOPBACKS.map((host) => isAnswered(port, host)));
  return answers.includes(true);
};

/** Those of `ports` a program of this machine listens on, in their order. */
export async function takenPortsOf(ports) {
  const taken = await Promise.all(ports.map(isTaken));
  return ports.filter((_port, index) => taken[index]);
}

/** The refusal of a run whose ports `taken` are held, or null when every one is free. */
export function portsRefusalOf(taken) {
  if (taken.length === 0) return null;
  return [
    `The end-to-end tests did not start: taken on this machine, ${taken.join(', ')}.`,
    'Another npm run e2e is most likely under way, here or in a worktree, and two would empty each',
    "other's database. Nothing was touched: wait for it to end, then run again.",
    `Who holds them: lsof -nP -iTCP:${taken.join(',')} -sTCP:LISTEN`,
  ].join('\n');
}
