import { Inject, Injectable } from '@nestjs/common';
import type { ChildProcess } from 'node:child_process';
import { createInterface } from 'node:readline';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { RunOutcomeUtils } from './utils/run-outcome.utils';
import { ProcessUtils } from '../common/utils/process.utils';
import type {
  ActiveJob,
  CacheHintsLine,
  InitCheck,
  JobEventInput,
  JobLineInput,
  JobOutput,
  JobProcess,
} from './sessions.interface';
import type { OwnStopReason } from './sessions.types';
import type { RunFailure } from '../protocol/runs/runs.interface';
import { RunEnvironmentUtils } from './utils/run-environment.utils';
import { RedactionUtils } from './utils/redaction.utils';
import { CacheHintsUtils } from './utils/cache-hints.utils';
import { homedir } from 'node:os';

// The harness of a job as a process of this machine: started in a process group of its own, with the
// environment built for it, what it prints parsed by its adapter and reported, its lines numbered
// after the last one, and stopped on its timeout, on servers it was given that its session did not
// load (D182: it fails), or on servers its session loaded that nothing hid (LocalRunner starts it
// again with them hidden).
@Injectable()
export class HarnessProcessService {
  constructor(
    private readonly processes: ProcessUtils,
    private readonly environments: RunEnvironmentUtils,
    private readonly outcomes: RunOutcomeUtils,
    private readonly redaction: RedactionUtils,
    private readonly cacheHints: CacheHintsUtils,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {}

  // Runs the harness until it exits, the timeout stops it, or a cancel does. The failure, if any.
  async run({
    job,
    area,
    adapter,
    binaryPath,
    invocation,
    report,
    output,
    active,
    tmpDir,
    machineVariables,
  }: JobProcess): Promise<RunFailure | null> {
    // Cancelled while its files were written: the harness is never started.
    if (active.stopReason) {
      return this.outcomes.failureOf({
        stopReason: active.stopReason,
        unknownServers: output.unknownServers,
        missingServers: output.missingServers,
        missingServersHelp: adapter.missingServersHelp,
        exit: { code: null },
        hasResult: false,
        lastStderr: '',
        timeoutMs: job.timeoutMs,
      });
    }
    const child = this.processes.spawnGroup(invocation.command, invocation.args, {
      cwd: area.cwd,
      env: this.environments.environmentFor({
        adapter,
        apiKey: job.secrets.harnessApiKey,
        repoPath: area.repoPath,
        tmpDir,
        machineVariables,
        harnessEnv: invocation.env,
        secretValues: output.secretValues,
      }),
    });
    active.child = child;
    const parser = adapter.createParser();
    // Its init read against what it was given first: a given server that did not load fails the
    // session, and no start again would load it (D182); then against what it may load: a server
    // nothing hid is remembered, and LocalRunner starts the session again with it hidden.
    const initChecks: readonly InitCheck[] = [
      {
        serversOf: (loaded) => adapter.serversMissing(invocation.givenServers, loaded),
        stop: (names) => {
          output.missingServers = names;
          this.stopItself(active, 'servers_missing');
        },
      },
      {
        serversOf: (loaded) =>
          adapter.serversNotKnown(
            invocation.knownServers,
            loaded.map((server) => server.name),
          ),
        stop: (names) => {
          adapter.rememberServers(binaryPath, names);
          output.unknownServers = names;
          this.stopItself(active, 'unknown_servers');
        },
      },
    ];
    // Its timeout less the time it waited for its machine's confirmation (D160): the wait counts in it.
    const timer = setTimeout(
      () => this.stopItself(active, 'timeout'),
      Math.max(0, job.timeoutMs - active.waitedMs),
    );

    createInterface({ input: child.stdout }).on('line', (line) => {
      for (const event of parser.parseLine(line)) {
        this.onEvent({ event, report, output, initChecks });
      }
    });
    createInterface({ input: child.stderr }).on('line', (line) => {
      if (line.trim() !== '') {
        output.lastStderr = this.redaction.redact(line.trim(), output.secretValues);
        this.report({ report, output, entry: { kind: 'stderr', message: line } });
      }
    });

    const exit = await this.processes.exitOf(child);
    clearTimeout(timer);
    return this.outcomes.failureOf({
      stopReason: active.stopReason,
      unknownServers: output.unknownServers,
      missingServers: output.missingServers,
      missingServersHelp: adapter.missingServersHelp,
      exit,
      hasResult: output.result !== null,
      lastStderr: output.lastStderr,
      timeoutMs: job.timeoutMs,
    });
  }

  // A line of the run's log, numbered after the last one.
  // Its command secrets' values never reach it (D153): each is written as its variable.
  report({ report, output, entry }: JobLineInput): void {
    output.seq += 1;
    report.log({
      kind: entry.kind,
      message: this.redaction.redact(entry.message, output.secretValues),
      nested: entry.nested,
      detail: this.redaction.redactOptional(entry.detail, output.secretValues),
      seq: output.seq,
    });
  }

  // A text without a value of the session's command secrets (D153): what leaves the Runner of a
  // Permission request it asks (D154).
  redacted(text: string, output: JobOutput): string {
    return this.redaction.redact(text, output.secretValues);
  }

  // The harness and every process it started; a job whose files are being written has none yet.
  terminate(child: ChildProcess | null): void {
    if (child) {
      this.processes.terminateGroup(child);
    }
  }

  // Stopped by what its own process did: its servers, its time. A stop already asked — a cancel, the
  // Runner's own end — is kept: a harness told to end may still print its init, and the run would
  // otherwise end for another reason, or start again.
  private stopItself(active: ActiveJob, reason: OwnStopReason): void {
    active.stopReason ??= reason;
    this.terminate(active.child);
  }

  // After a failed tool's output, a line of the Runner's for each folder of code its sandbox
  // refused: the command that opens it on this machine.
  private hintCaches({ report, output, text, kind }: CacheHintsLine): void {
    const folders = this.cacheHints.foldersOf({
      kind,
      text,
      home: homedir(),
      hinted: output.hintedCaches,
    });
    folders.forEach((folder) => {
      output.hintedCaches.push(folder);
      this.report({
        report,
        output,
        entry: {
          kind: 'system',
          message: this.cacheHints.messageOf(folder, this.config.edition),
          nested: false,
        },
      });
    });
  }

  private onEvent({ event, report, output, initChecks }: JobEventInput): void {
    switch (event.type) {
      case 'log': {
        const { kind, message, nested, detail } = event;
        this.report({ report, output, entry: { kind, message, nested, detail } });
        this.hintCaches({ report, output, text: detail ?? message, kind });
        return;
      }
      case 'init': {
        // The servers it started with, read by its checks in order: the first that finds any stops
        // this session before its agent works, and it is not reported as the run's session.
        const stopped = initChecks
          .map((check) => ({ check, servers: check.serversOf(event.mcpServers) }))
          .find(({ servers }) => servers.length > 0);
        if (stopped) {
          stopped.check.stop(stopped.servers);
          return;
        }
        output.sessionId = event.sessionId ?? null;
        report.init(event);
        return;
      }
      case 'result':
        output.result = this.redaction.redactedResult(event, output.secretValues);
        return;
      default: {
        const exhaustive: never = event;
        return exhaustive;
      }
    }
  }
}
