import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { ProcessUtils } from '../../src/common/utils/process.utils';
import { PauseUtils } from '../../src/common/utils/pause.utils';

// `ProcessUtils` over real `node` processes: `execFile` reads its output whole, multibyte included,
// answers the code and stderr of a failure and the reason of a missing binary, and on an aborted
// signal or a timeout answers and stops the child the command started too; `exitOf` resolves after
// the grace when a child left behind holds the pipes; `stopGroup` returns once the process and its
// child are gone; `launch` runs a command on its own with the environment given, and a command
// that does not exist fails nothing.
const processes = new ProcessUtils(new PauseUtils());
const NODE = process.execPath;

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

// A script that starts a child of its own, inheriting its output, prints that child's pid, and then
// either waits for ever or exits at once, leaving the child behind with its pipes.
const parentOf = (then: 'waits' | 'exits') =>
  [
    "const { spawn } = require('node:child_process');",
    "const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'inherit' });",
    'console.log(child.pid);',
    then === 'exits' ? 'process.exit(0);' : 'setInterval(() => {}, 1000);',
  ].join('\n');

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('ProcessUtils.execFile', () => {
  test('Given a command that succeeds, when it runs, then its output is read whole, multibyte included', async () => {
    const result = await processes.execFile({
      file: NODE,
      args: ['-e', "process.stdout.write('héllo · 🚀')"],
    });

    expect(result).toEqual({ code: 0, stdout: 'héllo · 🚀', stderr: '' });
  });

  test('Given a command that fails, when it runs, then its code and its stderr are answered', async () => {
    const result = await processes.execFile({
      file: NODE,
      args: ['-e', "process.stderr.write('not logged in'); process.exit(3)"],
    });

    expect(result).toEqual({ code: 3, stdout: '', stderr: 'not logged in' });
  });

  test('Given a binary that does not exist, when it runs, then it fails with the reason', async () => {
    const result = await processes.execFile({ file: '/no/such/binary', args: [] });

    expect(result.code).toBe(1);
    expect(result.stderr).toContain('ENOENT');
  });

  test('Given a command that hangs, when its signal is aborted, then it is stopped at once with the reason, its child too; one aborted before it starts never runs on', async () => {
    const stopping = new AbortController();
    const started = Date.now();
    const running = processes.execFile({
      file: NODE,
      args: ['-e', parentOf('waits')],
      timeoutMs: 60_000,
      signal: stopping.signal,
    });
    await pause(300);
    stopping.abort();
    const result = await running;
    const aborted = new AbortController();
    aborted.abort();
    const never = await processes.execFile({
      file: NODE,
      args: ['-e', 'setInterval(() => {}, 1000)'],
      timeoutMs: 60_000,
      signal: aborted.signal,
    });

    expect(result.code).not.toBe(0);
    expect(result.stderr).toBe(`${NODE} was stopped`);
    expect(Date.now() - started).toBeLessThan(10_000);
    await pause(200);
    expect(alive(Number(result.stdout.trim()))).toBe(false);
    expect(never.code).not.toBe(0);
  });

  test('Given a command that hangs with a child holding its pipes, when its timeout fires, then it is answered and the child is stopped too', async () => {
    // when
    const started = Date.now();
    const result = await processes.execFile({
      file: NODE,
      args: ['-e', parentOf('waits')],
      timeoutMs: 500,
    });

    // then
    const childPid = Number(result.stdout.trim());
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('timed out after 500 ms');
    expect(Date.now() - started).toBeLessThan(5_000);
    await pause(100);
    expect(alive(childPid)).toBe(false);
  }, 15_000);
});

describe('ProcessUtils.exitOf and stopGroup', () => {
  test('Given a process that exits leaving a child with its pipes, when its exit is awaited, then it resolves after the grace instead of never', async () => {
    // given
    const parent = processes.spawnGroup(NODE, ['-e', parentOf('exits')], {});
    let childPid = 0;
    parent.stdout.on('data', (chunk: Buffer) => {
      childPid = Number(chunk.toString().trim());
    });

    // when
    const exit = await processes.exitOf(parent);

    // then
    expect(exit).toEqual({ code: 0 });
    expect(alive(childPid)).toBe(true);
    await processes.stopGroup(parent);
    await pause(100);
    expect(alive(childPid)).toBe(false);
  }, 15_000);

  test('Given a running process and its child, when the group is stopped, then both are gone once it returns', async () => {
    // given
    const parent = processes.spawnGroup(NODE, ['-e', parentOf('waits')], {});
    const childPid = await new Promise<number>((resolve) =>
      parent.stdout.once('data', (chunk: Buffer) => resolve(Number(chunk.toString().trim()))),
    );

    // when
    await processes.stopGroup(parent);

    // then
    await pause(100);
    expect({ parent: alive(parent.pid ?? 0), child: alive(childPid) }).toEqual({
      parent: false,
      child: false,
    });
  }, 15_000);
});

describe('ProcessUtils.launch', () => {
  test('Given a command, when it is launched, then it runs on its own with the environment given, nothing waiting for it', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'atw-launch-'));
    const file = join(dir, 'seen');
    const script = "require('node:fs').writeFileSync(process.argv[1], process.env.ONLY ?? 'none')";

    processes.launch(NODE, ['-e', script, file], { ONLY: 'given' });

    await expect
      .poll(() => readFile(file, 'utf8').catch(() => ''), { timeout: 5_000 })
      .toBe('given');
    await rm(dir, { recursive: true, force: true });
  });

  test('Given a command that does not exist, when it is launched, then nothing fails', async () => {
    processes.launch('atw-no-such-command', ['https://tillerly.acme.example'], {});

    await pause(200);
  });
});
