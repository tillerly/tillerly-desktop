import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { createWriteStream, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { START_TIMEOUT_MS, STACK_DIR } from './stack.constants';

const LOGS_DIR = resolve(STACK_DIR, 'logs');
const POLL_MS = 250;

// The processes of the stack: a step of its build run to its end, a process started with exactly
// the environment given, waited for until its URL answers, and stopped; what each printed is in
// .stack/logs/<name>.log.
//
// A step of the build, to its end; what it printed is in .stack/logs/<name>.log when it fails.
export const runStep = (
  name: string,
  command: string,
  args: readonly string[],
  cwd: string,
  env: NodeJS.ProcessEnv = {},
): void => {
  const step = spawnSync(command, args, {
    cwd,
    env: { ...process.env, ...env },
    encoding: 'utf8',
  });
  if (step.status !== 0) {
    mkdirSync(LOGS_DIR, { recursive: true });
    writeFileSync(
      resolve(LOGS_DIR, `${name}.log`),
      `${step.error?.message ?? ''}${step.stdout ?? ''}${step.stderr ?? ''}`,
    );
    throw new Error(
      `The end-to-end stack's step "${name}" failed: see e2e/.stack/logs/${name}.log`,
    );
  }
};

// A process of the stack, its output in .stack/logs/<name>.log, with exactly the environment given:
// never the shell's secrets beyond what it needs to find node.
export const startProcess = (
  name: string,
  command: string,
  args: readonly string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
): ChildProcess => {
  mkdirSync(LOGS_DIR, { recursive: true });
  const log = createWriteStream(resolve(LOGS_DIR, `${name}.log`));
  const child = spawn(command, args, {
    cwd,
    env: { PATH: process.env.PATH, HOME: process.env.HOME, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout?.pipe(log);
  child.stderr?.pipe(log);
  return child;
};

// Waits until the URL answers, or the process ended, or the time ran out.
export const waitForUrl = async (name: string, url: string, child: ChildProcess): Promise<void> => {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(
        `The end-to-end stack's ${name} exited (${child.exitCode}): see e2e/.stack/logs/${name}.log`,
      );
    }
    const answered = await fetch(url).then(
      (response) => response.status < 500,
      () => false,
    );
    if (answered) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  throw new Error(
    `The end-to-end stack's ${name} did not answer ${url}: see e2e/.stack/logs/${name}.log`,
  );
};

export const stopProcess = (child: ChildProcess): Promise<void> =>
  new Promise((resolve) => {
    if (child.exitCode !== null) {
      resolve();
      return;
    }
    child.once('exit', () => resolve());
    child.kill('SIGTERM');
  });
