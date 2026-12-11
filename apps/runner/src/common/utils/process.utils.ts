import { Injectable } from '@nestjs/common';
import { spawn, type ChildProcess, type ChildProcessByStdio } from 'node:child_process';
import type { Readable } from 'node:stream';
import {
  CLOSE_GRACE_MS,
  EXEC_MAX_BUFFER,
  EXEC_TIMEOUT_MS,
  KILL_GRACE_MS,
} from '../common.constants';
import type { ExecOptions, ExecResult, SpawnPlace, ProcessExit } from '../common.interface';
import { PauseUtils } from './pause.utils';

// The processes the service starts, each in a process group of its own: stopping one stops what it
// started too — the shell an agent opened, the git push it runs, an MCP server it spawned — which
// signalling the process alone would leave running, holding its pipes open.
@Injectable()
export class ProcessUtils {
  constructor(private readonly pause: PauseUtils) {}

  // Never a shell: the arguments are an array. Its output is read, nothing is written to it.
  spawnGroup(
    file: string,
    args: readonly string[],
    { cwd, env }: SpawnPlace,
  ): ChildProcessByStdio<null, Readable, Readable> {
    return spawn(file, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  }

  // A process left to run on its own — the browser opened on a pairing's link: never a shell, its
  // output ignored, its failure to start (no such command) ignored too, and nothing waits for it.
  launch(file: string, args: readonly string[], env: NodeJS.ProcessEnv): void {
    spawn(file, args, { env, stdio: 'ignore', detached: true })
      .once('error', () => undefined)
      .unref();
  }

  // Resolves once the process exited, and its pipes closed or the grace to close them ran out.
  exitOf(child: ChildProcess): Promise<ProcessExit> {
    return new Promise((resolve) => {
      child.once('error', (error) => resolve({ code: null, error }));
      child.once('exit', (code) => {
        const late = setTimeout(() => {
          child.stdout?.destroy();
          child.stderr?.destroy();
          resolve({ code });
        }, CLOSE_GRACE_MS);
        child.once('close', () => {
          clearTimeout(late);
          resolve({ code });
        });
      });
    });
  }

  // SIGTERM to the whole group, then SIGKILL to whatever is left of it after the grace.
  terminateGroup(child: ChildProcess): void {
    this.signalGroup(child, 'SIGTERM');
    setTimeout(() => this.signalGroup(child, 'SIGKILL'), KILL_GRACE_MS).unref();
  }

  // As terminateGroup, but waits until the group is gone or killed: for a shutdown, which must not
  // leave before.
  async stopGroup(child: ChildProcess): Promise<void> {
    this.signalGroup(child, 'SIGTERM');
    await Promise.race([this.exitOf(child), this.pause.for(KILL_GRACE_MS)]);
    this.signalGroup(child, 'SIGKILL');
  }

  // Runs a command and never rejects: a failure is a non-zero code. Its timeout stops its group, and
  // so does its signal, once aborted.
  async execFile({
    file,
    args,
    cwd,
    timeoutMs = EXEC_TIMEOUT_MS,
    env,
    signal,
  }: ExecOptions): Promise<ExecResult> {
    const child = this.spawnGroup(file, args, { cwd, env });
    const stdout = this.collect(child.stdout);
    const stderr = this.collect(child.stderr);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      this.terminateGroup(child);
    }, timeoutMs);
    const stop = () => this.terminateGroup(child);
    signal?.addEventListener('abort', stop, { once: true });
    if (signal?.aborted) {
      stop();
    }
    const exit = await this.exitOf(child);
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
    const out = stdout();
    const err = stderr();
    const failure =
      exit.error?.message ??
      (timedOut ? `${file} timed out after ${timeoutMs} ms` : null) ??
      (signal?.aborted ? `${file} was stopped` : null);
    return exit.code === 0 && !failure
      ? { code: 0, stdout: out, stderr: err }
      : { code: exit.code || 1, stdout: out, stderr: err || failure || `${file} failed` };
  }

  // The text a pipe carried, decoded once at the end so that no character is split, up to the cap.
  private collect(stream: Readable): () => string {
    const chunks: Buffer[] = [];
    let size = 0;
    stream.on('data', (chunk: Buffer) => {
      if (size < EXEC_MAX_BUFFER) {
        chunks.push(chunk);
        size += chunk.length;
      }
    });
    return () => Buffer.concat(chunks).subarray(0, EXEC_MAX_BUFFER).toString('utf8');
  }

  // A group that is gone already answers ESRCH, which is what was wanted.
  private signalGroup(child: ChildProcess, signal: NodeJS.Signals): void {
    if (child.pid === undefined) {
      return;
    }
    try {
      process.kill(-child.pid, signal);
    } catch {
      // The group is gone.
    }
  }
}
