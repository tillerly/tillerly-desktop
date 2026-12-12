import { spawn, type ChildProcess } from 'node:child_process';
import { FAKE_DIR, STARTED_MS } from '../e2e.constants';
import type { RunningFake } from './e2e.interface';

// The fake control plane (D172, apps/fake-control-plane) as a contributor runs it — npm run fake, a
// process of its own, never imported —, on a free port of 127.0.0.1, its example person's email and
// password read from what it prints. A test sets what it answers through its control (/_control): the
// minimum of Tillerly Desktop.
const LISTENS = /listens on (http:\/\/127\.0\.0\.1:\d+)/;
const SIGNS_IN = /Sign in as (\S+), password (\S+)/;
const NO_CONTENT = 204;

const startedFrom = (child: ChildProcess): Promise<RunningFake> =>
  new Promise((resolveStarted, reject) => {
    let printed = '';
    const timer = setTimeout(
      () => reject(new Error(`The fake control plane did not start:\n${printed}`)),
      STARTED_MS,
    );
    child.stdout?.on('data', (chunk: Buffer) => {
      printed += chunk.toString('utf8');
      const listens = LISTENS.exec(printed);
      const signsIn = SIGNS_IN.exec(printed);
      if (listens?.[1] && signsIn?.[1] && signsIn[2]) {
        clearTimeout(timer);
        resolveStarted({
          url: listens[1],
          email: signsIn[1],
          password: signsIn[2],
          stop: () => child.kill('SIGTERM'),
        });
      }
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`The fake control plane exited with ${code}:\n${printed}`));
    });
  });

// The fake control plane for Tillerly Desktop's specs: started as a process of its own on a free
// port (`startFake`), its example person read from what it prints, and the minimum version of
// Tillerly Desktop it supports set through its control (`requireDesktop`).
export const startFake = (): Promise<RunningFake> =>
  startedFrom(
    spawn('npx', ['tsx', 'src/main.ts', '--port', '0'], {
      cwd: FAKE_DIR,
      env: { PATH: process.env.PATH ?? '', HOME: process.env.HOME ?? '' },
      stdio: ['ignore', 'pipe', 'pipe'],
    }),
  );

// The minimum version of Tillerly Desktop the fake supports from now on (POST /_control/desktop-minimum).
export const requireDesktop = async (fake: RunningFake, minimum: string): Promise<void> => {
  const answer = await fetch(`${fake.url}/_control/desktop-minimum`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ minimum }),
  });
  if (answer.status !== NO_CONTENT) {
    throw new Error(`The fake refused the minimum: ${answer.status} ${await answer.text()}`);
  }
};
