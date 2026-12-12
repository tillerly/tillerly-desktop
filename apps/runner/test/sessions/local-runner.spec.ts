import { existsSync } from 'node:fs';
import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { Checkout } from '../../src/projects/checkout.port';
import type { WorkingArea } from '../../src/projects/projects.interface';
import type { RunJob, RunLogLine, RunReporter } from '../../src/protocol/runs/runs.interface';
import type { InitEvent } from '../../src/protocol/runs/runs.types';
import type { HarnessInvocation, HarnessRunSpec } from '../../src/harnesses/harnesses.interface';
import { RunningSessionsService } from '../../src/ticket-tools/running-sessions.service';
import type { RunningSession } from '../../src/ticket-tools/ticket-tools.interface';
import {
  cloneAt,
  EVENTS,
  localRunnerOver,
  machineConfirmationsOver,
  RUNNER_RELAY_URL,
  RUNNER_TOOLS_URL,
  ScriptHarnessAdapter,
} from './local-runner-fixtures';
import { permissionsOver } from '../permissions/permission-fixtures';
import { FolderNotPrivate, FolderNotUnderRoot } from '../../src/common/common.errors';
import { LinkToUnreadFile } from '../../src/sessions/sessions.errors';
import { RUN_TMP_PREFIX } from '../../src/sessions/sessions.constants';
import { OutsideImportsApproved } from '../../src/harnesses/claude/claude.errors';

// LocalRunner running a job in this process: its working area released whatever happens, its
// harness started in the repository its checkout found with its sandbox, tools and MCP servers
// (D86, D182), a server loaded unasked hidden or the session failed, a clone stopped by a cancel,
// and its log, start and result reported however its sessions end.

// The report of a session that runs no command: no sandbox, no proxy, no destination (D133).
const NO_SANDBOX = { mode: 'none', destinations: [], otherDestinations: 0 };

let base: string;
// The project of the jobs, as the Runner's checkout finds it: its clone, by its git remote.
let project: { path: string; remoteUrl: string };

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-local-runner-'));
  project = {
    path: join(base, 'repos', 'checkout'),
    remoteUrl: 'git@bitbucket.org:acme/checkout.git',
  };
  // A clone of the repositories folder, found by its git remote.
  cloneAt(join(base, 'repos', 'checkout'), project.remoteUrl);
});

afterEach(() => rm(base, { recursive: true, force: true }));

// A resolver's job: it names its project, never a path of this machine; the dispatch wrote 3 lines
// of its log before.
const jobOf = (): RunJob => ({
  runId: 'run-1',
  harnessKey: 'script',
  model: 'sonnet',
  timeoutMs: 60_000,
  prompt: 'Work in {{repoPath}}, one worktree per ticket in {{worktreesDir}}',
  policy: { files: 'read', shell: 'none', git: { access: 'none' }, mcp: [] },
  resumeSessionId: null,
  workspace: {
    kind: 'worktrees',
    source: 'folder',
    project: {
      id: 'project-1',
      name: 'checkout',
      remoteUrl: 'git@bitbucket.org:acme/checkout.git',
      cloneUrl: 'git@bitbucket.org:acme/checkout.git',
      baseBranch: 'main',
    },
    slot: 1,
    tickets: [{ key: 'PAY-1', branch: 'fix/PAY-1' }],
  },
  unreachableHosts: ['bitbucket.org', '*.bitbucket.org'],
  memberPolicy: { commands: [], destinations: [], secrets: [] },
  secrets: {
    harnessApiKey: 'sk-test',
    mcpServers: {
      atlassian: {
        type: 'http',
        url: 'https://mcp.example/atlassian',
        headers: { Authorization: 'Bearer secret' },
      },
    },
    runToken: 'run-token',
  },
  logSeq: 3,
  tenant: { id: 'tenant-acme', name: 'Acme' },
});

const runsDir = () => join(base, 'data', 'runs');

const runnerOf = (adapter: ScriptHarnessAdapter, checkout?: Checkout) =>
  localRunnerOver({
    adapter,
    reposRoot: join(base, 'repos'),
    dataDir: join(base, 'data'),
    checkout,
  });

// A checkout that answers one working area, and keeps what the Runner released.
class AnsweredCheckout extends Checkout {
  readonly released: WorkingArea[] = [];

  constructor(private readonly area: WorkingArea) {
    super();
  }

  resolve(): Promise<WorkingArea> {
    return Promise.resolve(this.area);
  }

  release(area: WorkingArea): void {
    this.released.push(area);
  }
}

// A checkout still cloning: it answers once its signal stops it, as the Runner's git does.
class CloningCheckout extends Checkout {
  signal: AbortSignal | null = null;

  resolve(_request: unknown, signal: AbortSignal): Promise<WorkingArea> {
    this.signal = signal;
    return new Promise((_resolve, reject) =>
      signal.addEventListener('abort', () => reject(new Error('git was stopped'))),
    );
  }

  release(): void {}
}

// The Runner's own clone of the project, as its checkout made it ready.
const clonedArea = (overrides: Partial<WorkingArea> = {}): WorkingArea => {
  const clone = join(base, 'data-clones', 'bitbucket.org', 'acme', 'checkout');
  return {
    cwd: clone,
    addDirs: [],
    ensureDirs: [],
    writable: [],
    repoPath: clone,
    paths: { repoPath: clone },
    clones: [clone],
    localSecrets: [],
    notices: [],
    tickets: [],
    otherSlotsTickets: [],
    ...overrides,
  };
};

// A reporter that keeps what it was told.
const recorder = (onInit: (event: InitEvent) => void = () => undefined) => {
  const lines: RunLogLine[] = [];
  const inits: InitEvent[] = [];
  const report: RunReporter = {
    log: (entry) => lines.push(entry),
    init: (event) => {
      inits.push(event);
      onInit(event);
    },
  };
  return { report, lines, inits };
};

describe('LocalRunner.run: a job, run in this process', () => {
  test('Given a working area its checkout had something to say about, when the job runs, then its log opens with it, before anything of the harness, and the area is released once the harness is over (D83)', async () => {
    // given
    const notice =
      'The fetch of checkout failed (fatal: unreachable): this session works on what was fetched before';
    const checkout = new AnsweredCheckout(clonedArea({ notices: [notice] }));
    await mkdir(join(base, 'data-clones', 'bitbucket.org', 'acme', 'checkout'), {
      recursive: true,
    });
    const { report, lines } = recorder();

    // when
    await runnerOf(
      new ScriptHarnessAdapter("console.log('init');console.log('result')"),
      checkout,
    ).run(jobOf(), report);

    // then
    expect(lines[0]).toMatchObject({ kind: 'system', message: notice, seq: 4 });
    expect(checkout.released).toEqual([clonedArea({ notices: [notice] })]);
  });

  test("Given a session whose build the sandbox refused cargo's sources twice, when it runs, then its log says once, after the tool's failure, which command opens that folder on this machine", async () => {
    // given
    const { report, lines } = recorder();
    const folder = join(homedir(), '.cargo', 'registry', 'src');

    // when
    await runnerOf(
      new ScriptHarnessAdapter(
        "console.log('init');console.log('cargo-refused');console.log('cargo-refused');console.log('result')",
      ),
    ).run(jobOf(), report);

    // then
    const hints = lines.filter((line) => line.kind === 'system' && line.message.includes(folder));
    expect(hints.map((line) => line.message)).toStrictEqual([
      `The sandbox refused ${folder}, which holds code run later outside it: to let this machine's sessions write it, run tillerly-runner config cache add ${folder}`,
    ]);
    // Right after the tool's first failure.
    const failure = lines.findIndex((line) => line.kind === 'tool_error');
    expect(lines[failure + 1]).toBe(hints.at(0));
  });

  test('Given a job whose checkout is still cloning, when it is cancelled, then the clone is stopped and the job ends cancelled — not refused — without starting its harness', async () => {
    // given
    const checkout = new CloningCheckout();
    const adapter = new ScriptHarnessAdapter("console.log('result')");
    const runner = runnerOf(adapter, checkout);
    const run = runner.run(jobOf(), recorder().report);
    await new Promise((resolve) => setTimeout(resolve, 50));

    // when
    const cancelled = runner.cancel('run-1');

    // then
    expect(cancelled).toBe(true);
    await expect(run).resolves.toMatchObject({
      result: null,
      failureKind: 'cancelled',
      sessionId: null,
    });
    expect(checkout.signal?.aborted).toBe(true);
    expect(adapter.specs).toEqual([]);
  });

  test('Given a job that fails once its area is resolved, when it runs, then its area is released all the same', async () => {
    // given
    await writeFile(join(base, 'a-file'), '');
    const area = clonedArea({ ensureDirs: [join(base, 'a-file', 'worktrees')] });
    const checkout = new AnsweredCheckout(area);

    // when
    const run = runnerOf(new ScriptHarnessAdapter("console.log('result')"), checkout).run(
      jobOf(),
      recorder().report,
    );

    // then
    await expect(run).rejects.toThrow();
    expect(checkout.released).toEqual([area]);
  });

  test('Given a job, when its harness runs to its end, then its log lines, its start and its result are reported, and its files are removed', async () => {
    // given
    const adapter = new ScriptHarnessAdapter(
      [
        "console.log('init')",
        "console.log(process.env.SCRIPT_API_KEY === 'sk-test' ? 'key' : 'no-key')",
        "console.error('a warning')",
        "console.log('result')",
      ].join(';'),
    );
    const { report, lines, inits } = recorder();
    const job = jobOf();

    // when
    const result = await runnerOf(adapter).run(job, report);

    // then
    expect(result).toEqual({
      result: EVENTS.get('result'),
      failure: null,
      failureKind: null,
      sessionId: 'session-1',
      sandbox: NO_SANDBOX,
    });
    expect(inits.map((event) => event.sessionId)).toEqual(['session-1']);
    expect(lines.map((line) => [line.kind, line.message])).toEqual(
      expect.arrayContaining([
        ['text', 'the API key is in the environment'],
        ['stderr', 'a warning'],
      ]),
    );
    // numbered after the lines the dispatch wrote, as the run's log stores them
    expect(lines.map((line) => line.seq)).toEqual([4, 5]);
    expect(adapter.specs[0]?.mcpServers).toEqual({
      ...job.secrets.mcpServers,
      // through the Runner's relay, which adds its own token (D94)
      workflow: {
        type: 'http',
        url: RUNNER_RELAY_URL,
        headers: { Authorization: 'Bearer run-token' },
      },
    });
    expect({
      ensured: existsSync(join(base, 'repos', 'checkout.tickets', 'slot-1', '.git-data')),
      files: existsSync(join(runsDir(), 'run-1')),
    }).toEqual({
      ensured: true,
      files: false,
    });
  });

  test('Given a job that names its project, when it runs, then the harness works in the repository the checkout found, with those paths in its prompt', async () => {
    const adapter = new ScriptHarnessAdapter("console.log('result')");

    await runnerOf(adapter).run(jobOf(), recorder().report);

    const worktreesDir = join(base, 'repos', 'checkout.tickets', 'slot-1');
    expect(
      adapter.specs.map(({ cwd, addDirs, prompt, filesDir }) => ({
        cwd,
        addDirs,
        prompt,
        filesDir,
      })),
    ).toEqual([
      {
        cwd: project.path,
        addDirs: [worktreesDir, project.path],
        prompt: `Work in ${project.path}, one worktree per ticket in ${worktreesDir}`,
        filesDir: join(runsDir(), 'run-1'),
      },
    ]);
  });

  test("Given a job granted the Runner's tools, when it runs, then its session reaches the Runner's MCP server with its run token, and one that is not granted them does not (D86)", async () => {
    const adapter = new ScriptHarnessAdapter("console.log('result')");
    const granted: RunJob = {
      ...jobOf(),
      policy: {
        ...jobOf().policy,
        mcp: [{ server: 'runner', harnessName: null, tools: ['push_branch'] }],
      },
    };

    await runnerOf(adapter).run(granted, recorder().report);
    await runnerOf(adapter).run({ ...jobOf(), runId: 'run-2' }, recorder().report);

    expect(adapter.specs[0]?.mcpServers.runner).toEqual({
      type: 'http',
      url: RUNNER_TOOLS_URL,
      headers: { Authorization: 'Bearer run-token' },
    });
    expect(adapter.specs[1]?.mcpServers.runner).toBeUndefined();
  });

  test("Given a job, when its harness starts, then the Runner's tools know its session by its run token, with its tickets' repositories, and forget it once it ends", async () => {
    const sessions = new RunningSessionsService();
    const seen: (RunningSession | null)[] = [];
    // The harness, asked what the tools know of its session as it starts.
    class Asking extends ScriptHarnessAdapter {
      prepare(spec: HarnessRunSpec): Promise<HarnessInvocation> {
        seen.push(sessions.of('run-token'));
        return super.prepare(spec);
      }
    }

    await localRunnerOver({
      adapter: new Asking("console.log('result')"),
      reposRoot: join(base, 'repos'),
      dataDir: join(base, 'data'),
      sessions,
    }).run(jobOf(), recorder().report);

    expect(
      seen.map((session) => [session?.runId, session?.tickets.map((ticket) => ticket.key)]),
    ).toEqual([['run-1', ['PAY-1']]]);
    expect(sessions.of('run-token')).toBeNull();
  });

  test("Given a job whose actor's commands are confined, when it runs, then the harness gets the sandbox of this machine — its slot's tickets, its run's TMPDIR and the caches writable, never the home — and one table of rules with its tickets' configuration, hooks and commondir and the other slots' tickets unwritable; and no sandbox for a job that is not, its rules all the same", async () => {
    const adapter = new ScriptHarnessAdapter("console.log('result')");

    await runnerOf(adapter).run(
      { ...jobOf(), policy: { ...jobOf().policy, shell: 'confined' } },
      recorder().report,
    );
    await runnerOf(adapter).run({ ...jobOf(), runId: 'run-2' }, recorder().report);

    const writable = adapter.specs[0]?.sandbox?.writable ?? [];
    expect(writable.slice(0, 2)).toStrictEqual([
      join(base, 'repos', 'checkout.tickets', 'slot-1'),
      join(`${join(base, 'data')}-tmp`, `${RUN_TMP_PREFIX}run-1`),
    ]);
    expect(writable).toContain(join(homedir(), '.npm', '_cacache'));
    expect(writable).not.toContain(join(homedir(), '.npm'));
    expect(writable).not.toContain(homedir());
    // The code hosts, whatever the job's hosts say.
    expect(adapter.specs[0]?.sandbox?.unreachable).toEqual(
      expect.arrayContaining(['github.com', 'gitlab.com', 'bitbucket.org', 'ssh.github.com']),
    );
    // Its harness's own login, never read.
    expect(adapter.specs[0]?.denials).toContainEqual({
      access: 'read',
      scope: 'path',
      target: join(homedir(), '.script', 'login.json'),
    });
    expect(adapter.specs[0]?.denials).toEqual(
      expect.arrayContaining(
        [
          { access: 'read', scope: 'path', target: join(homedir(), '.ssh') },
          { access: 'read', scope: 'path', target: join(homedir(), '.aws') },
        ]
          .concat(
            ['config', 'hooks', 'commondir'].map((name) => ({
              access: 'write',
              scope: 'path',
              target: join(base, 'repos', 'checkout.tickets', 'slot-1', '.git-data', 'PAY-1', name),
            })),
          )
          .concat({
            access: 'write',
            scope: 'path',
            target: join(base, 'repos', 'checkout.tickets', 'slot-2'),
          }),
      ),
    );
    expect(adapter.specs[1]?.sandbox).toBeNull();
    expect(adapter.specs[1]?.denials).toContainEqual({
      access: 'read',
      scope: 'path',
      target: join(homedir(), '.ssh'),
    });
  });

  test("Given a job whose project cannot be checked out on this machine, when it is run, then it rejects by the project's name and starts no harness", async () => {
    const adapter = new ScriptHarnessAdapter("console.log('result')");
    const elsewhere: RunJob = {
      ...jobOf(),
      workspace: {
        kind: 'worktrees',
        source: 'folder',
        project: {
          id: 'project-1',
          name: 'checkout',
          remoteUrl: 'git@bitbucket.org:acme/x.git',
          cloneUrl: null,
          baseBranch: null,
        },
        slot: 1,
        tickets: [],
      },
    };

    await expect(runnerOf(adapter).run(elsewhere, recorder().report)).rejects.toThrow(
      'checkout cannot be checked out on this machine: it is not in the repositories folder',
    );
    expect(adapter.specs).toEqual([]);
  });

  test('Given a harness that loads an MCP server the session is not given and nothing hid, when it starts, then it is stopped before its agent works and started again with that server hidden, and only the second session is the run’s', async () => {
    const adapter = new ScriptHarnessAdapter(
      "console.log('init-gmail'); setTimeout(() => console.log('result'), 10000)",
      "console.log('init'); console.log('result')",
    );
    const { report, lines, inits } = recorder();

    const result = await runnerOf(adapter).run(jobOf(), report);

    expect(result.failure).toBeNull();
    expect(adapter.specs).toHaveLength(2);
    expect(adapter.remembered).toEqual(['claude.ai Gmail']);
    expect(inits.map((event) => event.sessionId)).toEqual(['session-1']);
    expect(lines.map((line) => line.message)).toContain(
      'The harness loaded MCP servers this session is not given (claude.ai Gmail): starting it again with them hidden',
    );
  });

  test('Given a stopped first session that printed a result and an error line as it died, when the second exits without a result, then the run fails as the second ended, never with the first one’s result', async () => {
    const adapter = new ScriptHarnessAdapter(
      "console.log('init-gmail'); console.log('result'); console.error('first'); setTimeout(() => undefined, 10000)",
      "console.log('init'); process.exit(1)",
    );

    const result = await runnerOf(adapter).run(jobOf(), recorder().report);

    expect(result).toEqual({
      result: null,
      failure: 'The harness exited with code 1 without a result',
      failureKind: 'no_result',
      sessionId: 'session-1',
      sandbox: NO_SANDBOX,
    });
  });

  test('Given the Runner stopping while a session is about to start again, when it stops, then the second session never starts and the run says the Runner stopped', async () => {
    const adapter = new ScriptHarnessAdapter(
      "console.log('init-gmail'); setTimeout(() => console.log('result'), 10000)",
      "console.log('init'); setTimeout(() => console.log('result'), 10000)",
    );
    const runner = runnerOf(adapter);
    const lines: RunLogLine[] = [];
    let stopping: Promise<void> = Promise.resolve();
    const report: RunReporter = {
      log: (line) => {
        lines.push(line);
        stopping = line.message.startsWith('The harness loaded MCP servers')
          ? runner.beforeApplicationShutdown()
          : stopping;
      },
      init: () => undefined,
    };

    const result = await runner.run(jobOf(), report);
    await stopping;

    expect(result).toMatchObject({
      result: null,
      failure: 'The Runner stopped while the run was in progress',
      failureKind: 'interrupted',
    });
  });

  test('Given a session given a server its harness did not load, when it starts, then it is stopped before its agent works, never started again even beside a server nothing hid, and the run fails servers_missing naming it (D182)', async () => {
    const adapter = new ScriptHarnessAdapter(
      "console.log('init-gmail'); setTimeout(() => console.log('result'), 10000)",
      "console.log('init'); console.log('result')",
      true,
      ['workflow', 'atlassian'],
    );
    const { report, inits } = recorder();

    const result = await runnerOf(adapter).run(jobOf(), report);

    expect(adapter.specs).toHaveLength(1);
    expect(adapter.remembered).toEqual([]);
    expect(inits).toEqual([]);
    expect(result).toMatchObject({
      result: null,
      failure:
        'MCP servers this session is given did not load, so it was stopped before its agent worked: atlassian (absent). Fix them in the script',
      failureKind: 'servers_missing',
      sessionId: null,
    });
  });

  test('Given a session whose given servers are all connected at its init, when it starts, then it runs to its result and its init is the run’s (D182)', async () => {
    const adapter = new ScriptHarnessAdapter(
      "console.log('init'); console.log('result')",
      "console.log('init'); console.log('result')",
      true,
      ['workflow'],
    );
    const { report, inits } = recorder();

    const result = await runnerOf(adapter).run(jobOf(), report);

    expect(result.failure).toBeNull();
    expect(adapter.specs).toHaveLength(1);
    expect(inits.map((event) => event.sessionId)).toEqual(['session-1']);
  });

  test('Given a harness that loads the same server nothing hid when started again, when it starts the second time, then the run fails naming it', async () => {
    const adapter = new ScriptHarnessAdapter(
      "console.log('init-gmail'); setTimeout(() => console.log('result'), 10000)",
      "console.log('init-gmail'); setTimeout(() => console.log('result'), 10000)",
      false,
    );

    const result = await runnerOf(adapter).run(jobOf(), recorder().report);

    expect(adapter.specs).toHaveLength(2);
    expect(result).toMatchObject({
      result: null,
      failure:
        'The harness loaded MCP servers this session is not given, and starting it again did not hide them: claude.ai Gmail',
      failureKind: 'unknown_servers',
      sessionId: null,
    });
  });

  test('Given a harness that exits without a result, when it ends, then the failure says so, with its last stderr line', async () => {
    const adapter = new ScriptHarnessAdapter("console.error('Not logged in'); process.exit(1)");

    const result = await runnerOf(adapter).run(jobOf(), recorder().report);

    expect(result).toEqual({
      result: null,
      failure: 'The harness exited with code 1 without a result: Not logged in',
      failureKind: 'no_result',
      sessionId: null,
      sandbox: NO_SANDBOX,
    });
  });

  test('Given a job of a harness the service does not know, when it is run, then it rejects', async () => {
    const runner = runnerOf(new ScriptHarnessAdapter(''));

    await expect(
      runner.run({ ...jobOf(), harnessKey: 'codex' }, recorder().report),
    ).rejects.toThrow('codex');
  });

  test('Given a job whose run id the protocol did not hold, when it climbs out of the runs, then it is refused before its harness, and the folder above the runs is left whole (D176)', async () => {
    const adapter = new ScriptHarnessAdapter('');
    const job = jobOf();
    job.runId = '..';
    await mkdir(runsDir(), { recursive: true });

    await expect(runnerOf(adapter).run(job, recorder().report)).rejects.toThrow(FolderNotUnderRoot);
    expect(adapter.specs).toStrictEqual([]);
    expect(existsSync(runsDir())).toBe(true);
  });

  test('Given a repository whose docs/setup.md is a link to its .env, when its job runs, then it is refused naming the link, before its harness is prepared: a CLAUDE.md importing it would load the secret (D176)', async () => {
    // given
    const adapter = new ScriptHarnessAdapter("console.log('result')");
    await writeFile(join(project.path, '.env'), 'TOKEN=decoy');
    await mkdir(join(project.path, 'docs'));
    await symlink(join(project.path, '.env'), join(project.path, 'docs', 'setup.md'));

    // when
    const run = runnerOf(adapter).run(jobOf(), recorder().report);

    // then
    await expect(run).rejects.toThrow(LinkToUnreadFile);
    await expect(run).rejects.toThrow(join(project.path, 'docs', 'setup.md'));
    expect(adapter.specs).toStrictEqual([]);
  });

  test("Given a harness whose own state refuses the session's folders, when its job runs, then it is refused before its harness is prepared (D176)", async () => {
    const adapter = new ScriptHarnessAdapter("console.log('result')");
    adapter.startRefusal = new OutsideImportsApproved(project.path, '/home/acme/.claude.json');

    await expect(runnerOf(adapter).run(jobOf(), recorder().report)).rejects.toThrow(
      OutsideImportsApproved,
    );
    expect(adapter.specs).toStrictEqual([]);
  });

  test('Given a repository whose link lands on a file it may read, when its job runs, then its harness starts', async () => {
    const adapter = new ScriptHarnessAdapter("console.log('result')");
    await writeFile(join(project.path, 'README.md'), '# checkout');
    await symlink(join(project.path, 'README.md'), join(project.path, 'CLAUDE.md'));

    await runnerOf(adapter).run(jobOf(), recorder().report);

    expect(adapter.specs).toHaveLength(1);
  });
});

describe('LocalRunner.cancel: a cancel goes through the port', () => {
  test('Given a running harness, when the run is cancelled through the Runner, then its process group stops and the result says cancelled', async () => {
    // given: a harness that would wait a minute
    const adapter = new ScriptHarnessAdapter(
      "console.log('init'); setTimeout(() => undefined, 60_000)",
    );
    const runner = runnerOf(adapter);
    const cancels: boolean[] = [];
    const { report } = recorder(() => cancels.push(runner.cancel('run-1')));

    // when
    const result = await runner.run(jobOf(), report);

    // then
    expect(cancels).toEqual([true]);
    expect(result).toEqual({
      result: null,
      failure: 'Cancelled from the dashboard',
      failureKind: 'cancelled',
      sessionId: 'session-1',
      sandbox: NO_SANDBOX,
    });
    expect(runner.cancel('run-1')).toBe(false);
  });

  test('Given no job of that run, when it is cancelled, then the Runner answers that it holds none', () => {
    expect(runnerOf(new ScriptHarnessAdapter('')).cancel('run-9')).toBe(false);
  });
});

describe('LocalRunner.beforeApplicationShutdown: Ctrl+C on the Runner', () => {
  test('Given a running harness, when the Runner process stops, then the harness is stopped and its files are gone before the shutdown ends', async () => {
    // given
    const adapter = new ScriptHarnessAdapter(
      "console.log('init'); setTimeout(() => undefined, 60_000)",
    );
    const runner = runnerOf(adapter);
    let started: () => void = () => undefined;
    const running = new Promise<void>((resolve) => {
      started = resolve;
    });
    const outcome = runner.run(jobOf(), recorder(() => started()).report);
    await running;

    // when
    await runner.beforeApplicationShutdown();

    // then
    expect(existsSync(join(runsDir(), 'run-1'))).toBe(false);
    expect((await outcome).result).toBeNull();
  });
});

describe('LocalRunner.removeFilesNotHeld: the files a killed Runner left behind', () => {
  test('Given the files of a run it no longer holds and of one it runs, when they are swept, then only the first are removed', async () => {
    // given: what a kill -9 left, and a harness running now
    await mkdir(join(runsDir(), 'run-left'), { recursive: true });
    await writeFile(join(runsDir(), 'run-left', 'mcp.json'), '{"token":"secret"}');
    const adapter = new ScriptHarnessAdapter(
      "console.log('init'); setTimeout(() => undefined, 60_000)",
    );
    const runner = runnerOf(adapter);
    let started: () => void = () => undefined;
    const running = new Promise<void>((resolve) => {
      started = resolve;
    });
    const outcome = runner.run(jobOf(), recorder(() => started()).report);
    await running;
    // the script harness writes no files of its own: the ones a real harness writes
    await mkdir(join(runsDir(), 'run-1'), { recursive: true });

    // when
    const removed = await runner.removeFilesNotHeld();

    // then
    expect({
      removed,
      left: existsSync(join(runsDir(), 'run-left')),
      held: existsSync(join(runsDir(), 'run-1')),
    }).toEqual({ removed: ['run-left'], left: false, held: true });
    runner.cancel('run-1');
    await outcome;
  });

  test("Given a run's TMPDIR it no longer holds and one it runs, when they are swept, then only the first is removed, and nothing of the temporary folder but the runs'", async () => {
    // given
    const tmp = `${join(base, 'data')}-tmp`;
    // as a run of its own made it: the user's alone
    await mkdir(join(tmp, `${RUN_TMP_PREFIX}run-left`), { recursive: true, mode: 0o700 });
    await mkdir(join(tmp, 'another-tool'), { recursive: true });
    const adapter = new ScriptHarnessAdapter(
      "console.log('init'); setTimeout(() => undefined, 60_000)",
    );
    const runner = runnerOf(adapter);
    let started: () => void = () => undefined;
    const running = new Promise<void>((resolve) => {
      started = resolve;
    });
    const outcome = runner.run(jobOf(), recorder(() => started()).report);
    await running;

    // when
    const removed = await runner.removeFilesNotHeld();

    // then
    expect({
      removed,
      left: existsSync(join(tmp, `${RUN_TMP_PREFIX}run-left`)),
      held: existsSync(join(tmp, `${RUN_TMP_PREFIX}run-1`)),
      other: existsSync(join(tmp, 'another-tool')),
    }).toEqual({ removed: ['run-left'], left: false, held: true, other: true });
    runner.cancel('run-1');
    await outcome;
    expect(existsSync(join(tmp, `${RUN_TMP_PREFIX}run-1`))).toBe(false);
  });

  test("Given a folder of a run's TMPDIR name that is not the user's alone, when it is swept, then it is left: a removal is never led through another user's folder of a shared /tmp", async () => {
    const tmp = `${join(base, 'data')}-tmp`;
    await mkdir(join(tmp, `${RUN_TMP_PREFIX}run-open`), { recursive: true, mode: 0o777 });
    await chmod(join(tmp, `${RUN_TMP_PREFIX}run-open`), 0o777);

    expect(await runnerOf(new ScriptHarnessAdapter('')).removeFilesNotHeld()).toEqual([]);
    expect(existsSync(join(tmp, `${RUN_TMP_PREFIX}run-open`))).toBe(true);
  });

  test("Given a run's TMPDIR made first, open to others, when its job runs, then it is refused before its harness", async () => {
    const adapter = new ScriptHarnessAdapter("console.log('result')");
    const tmp = `${join(base, 'data')}-tmp`;
    await mkdir(join(tmp, `${RUN_TMP_PREFIX}run-1`), { recursive: true });
    await chmod(join(tmp, `${RUN_TMP_PREFIX}run-1`), 0o777);

    await expect(runnerOf(adapter).run(jobOf(), recorder().report)).rejects.toThrow(
      FolderNotPrivate,
    );
    expect(adapter.specs).toStrictEqual([]);
  });

  test("Given private folders of the temporary folder another tool named tillerly-, or the runs' prefix with no id after it, when they are swept, then each is left: only a run's folder is taken for one", async () => {
    const tmp = `${join(base, 'data')}-tmp`;
    const others = ['tillerly-copy-ab12cd', `${RUN_TMP_PREFIX}Ab12Cd`, RUN_TMP_PREFIX, 'tillerly-'];
    await Promise.all(
      others.map((name) => mkdir(join(tmp, name), { recursive: true, mode: 0o700 })),
    );

    expect(await runnerOf(new ScriptHarnessAdapter('')).removeFilesNotHeld()).toEqual([]);
    expect(others.filter((name) => !existsSync(join(tmp, name)))).toEqual([]);
  });

  test('Given no run ever wrote its files, when they are swept, then nothing is removed', async () => {
    expect(await runnerOf(new ScriptHarnessAdapter('')).removeFilesNotHeld()).toEqual([]);
  });
});

describe('LocalRunner: its session’s Permission requests (D154)', () => {
  // A job granted ask_permission, as a control plane since D154 grants every agent.
  const askingJob = (): RunJob => {
    const job = jobOf();
    job.policy = {
      files: 'read',
      shell: 'none',
      git: { access: 'none' },
      mcp: [{ server: 'runner', harnessName: null, tools: ['ask_permission'] }],
    };
    return job;
  };

  test('Given a job granted ask_permission, when its harness runs, then its Permission requests are taken while it runs — its spec asks, within its timeout — and forgotten once it ends', async () => {
    const confirmations = machineConfirmationsOver(join(base, 'data'));
    const permissions = permissionsOver(confirmations).requests;
    const seen: boolean[] = [];
    // The harness, asked whether its session's asks are taken as it starts.
    class Asking extends ScriptHarnessAdapter {
      prepare(spec: HarnessRunSpec): Promise<HarnessInvocation> {
        seen.push(permissions.sessionOf('run-1').asks);
        return super.prepare(spec);
      }
    }
    const adapter = new Asking("console.log('result')");

    await localRunnerOver({
      adapter,
      reposRoot: join(base, 'repos'),
      dataDir: join(base, 'data'),
      confirmations,
      permissions,
    }).run(askingJob(), recorder().report);

    expect(seen).toEqual([true]);
    expect(adapter.specs[0]).toMatchObject({ asksPermissions: true, timeoutMs: 60_000 });
    expect(() => permissions.sessionOf('run-1')).toThrow(
      'No session of run run-1 asks for permissions on this Runner now',
    );
  });

  test('Given a job of a control plane before D154, not granted ask_permission, when its harness runs, then its session asks nothing', async () => {
    const adapter = new ScriptHarnessAdapter("console.log('result')");

    await runnerOf(adapter).run(jobOf(), recorder().report);

    expect(adapter.specs[0]).toMatchObject({ asksPermissions: false });
  });
});
