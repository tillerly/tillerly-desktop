import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { filter, firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { ConfirmationLine } from '../../src/protocol/control/control.types';
import type { HarnessInvocation, HarnessRunSpec } from '../../src/harnesses/harnesses.interface';
import type { AgentPolicy } from '../../src/protocol/harnesses/harnesses.types';
import type { MemberGrants } from '../../src/protocol/policies/policies.types';
import type { RunJob, RunLogLine } from '../../src/protocol/runs/runs.interface';
import { OutsideCommandsUtils } from '../../src/permissions/utils/outside-commands.utils';
import { RedactionUtils } from '../../src/sessions/utils/redaction.utils';
import { permissionsOver } from '../permissions/permission-fixtures';
import {
  localRunnerOver,
  machineConfirmationsOver,
  memberPolicyUtils,
  ScriptHarnessAdapter,
} from './local-runner-fixtures';

// A member's Policy on the Runner (D153): the code's fixed limits checked again whatever the job says,
// each command secret run before the harness into its environment, and its value never in the log;
// only what the machine confirmed runs outside the sandbox (D160).

let base: string;

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-member-policy-'));
  const clone = join(base, 'repos', 'checkout');
  await mkdir(clone, { recursive: true });
  execFileSync('git', ['init', '-q', clone]);
  execFileSync('git', [
    '-C',
    clone,
    'remote',
    'add',
    'origin',
    'git@bitbucket.org:acme/checkout.git',
  ]);
});

afterEach(() => rm(base, { recursive: true, force: true }));

const NOTHING: MemberGrants = { commands: [], destinations: [], secrets: [] };
const TOKEN_SECRET = { variable: 'GCP_TOKEN', command: 'printf ya29.secret-token-value' };

const READ_ONLY: AgentPolicy = { files: 'read', shell: 'none', git: { access: 'none' }, mcp: [] };
const CONFINED: AgentPolicy = {
  files: 'edit_worktrees',
  shell: 'confined',
  git: { access: 'none' },
  mcp: [],
};

// A triage's job on the checkout, its member's Policy and its agent's policy as given.
const jobWith = (memberPolicy: MemberGrants, policy: AgentPolicy): RunJob => ({
  runId: 'run-1',
  harnessKey: 'script',
  model: 'sonnet',
  timeoutMs: 60_000,
  prompt: 'Read the logs',
  policy,
  resumeSessionId: null,
  workspace: {
    kind: 'repository',
    source: 'folder',
    project: {
      id: 'project-1',
      name: 'checkout',
      remoteUrl: 'git@bitbucket.org:acme/checkout.git',
      cloneUrl: 'git@bitbucket.org:acme/checkout.git',
      baseBranch: 'main',
      sshKeyPath: null,
    },
  },
  unreachableHosts: [],
  memberPolicy,
  secrets: { harnessApiKey: null, mcpServers: {}, runToken: 'run-token' },
  logSeq: 0,
  tenant: { id: 'tenant-acme', name: 'Acme' },
});

// The job run on a machine that confirmed the lines given (D160), with no Runner app to ask.
const run = async (
  script: string,
  memberPolicy: MemberGrants,
  confirmed: readonly ConfirmationLine[] = [],
  policy: AgentPolicy = READ_ONLY,
) => {
  const lines: RunLogLine[] = [];
  const adapter = new ScriptHarnessAdapter(script);
  const confirmations = machineConfirmationsOver(join(base, 'data'));
  for (const line of confirmed) {
    await confirmations.confirm(line);
  }
  const runner = localRunnerOver({
    adapter,
    reposRoot: join(base, 'repos'),
    dataDir: join(base, 'data'),
    confirmations,
  });
  const outcome = runner.run(jobWith(memberPolicy, policy), {
    log: (line) => lines.push(line),
    init: () => undefined,
  });
  return { outcome, lines, adapter };
};

describe("LocalRunner: a member's Policy (D153)", () => {
  test('Given a command secret and a job granted ask_permission, when its harness starts, then its session’s Permission requests write the value as its variable: what a request carries to the API is redacted by the session’s own secrets (D154)', async () => {
    const confirmations = machineConfirmationsOver(join(base, 'data'));
    await confirmations.confirm(TOKEN_SECRET);
    const permissions = permissionsOver(confirmations).requests;
    const redacted: string[] = [];
    // The harness, reading what its session's requests would carry as it starts.
    class Asking extends ScriptHarnessAdapter {
      prepare(spec: HarnessRunSpec): Promise<HarnessInvocation> {
        redacted.push(permissions.sessionOf('run-1').redact('token ya29.secret-token-value'));
        return super.prepare(spec);
      }
    }
    const job = jobWith({ commands: [], destinations: [], secrets: [TOKEN_SECRET] }, READ_ONLY);
    job.policy = {
      files: 'read',
      shell: 'none',
      git: { access: 'none' },
      mcp: [{ server: 'runner', harnessName: null, tools: ['ask_permission'] }],
    };

    await localRunnerOver({
      adapter: new Asking("console.log('result')"),
      reposRoot: join(base, 'repos'),
      dataDir: join(base, 'data'),
      confirmations,
      permissions,
    }).run(job, { log: () => undefined, init: () => undefined });

    expect(redacted).toEqual(['token $GCP_TOKEN']);
  });

  test('Given a command secret, when the job runs, then its command fills the harness’s environment before it starts, and the log names it by its variable, never its value', async () => {
    const { outcome, lines } = await run(
      'console.error("signed with " + process.env.GCP_TOKEN)',
      { commands: [], destinations: [], secrets: [TOKEN_SECRET] },
      [TOKEN_SECRET],
    );

    await outcome;
    const said = lines.map((line) => line.message);
    expect(said).toContain('signed with $GCP_TOKEN');
    expect(said).toContain("$GCP_TOKEN filled by its member's command, run outside the sandbox");
    expect(JSON.stringify(lines)).not.toContain('ya29.secret-token-value');
  });

  test('Given a harness that prints a command secret on its last error line and exits with no result, when the job fails, then its failure names the variable, never the value', async () => {
    const { outcome } = await run(
      'console.error("refused with " + process.env.GCP_TOKEN); process.exit(1)',
      { commands: [], destinations: [], secrets: [TOKEN_SECRET] },
      [TOKEN_SECRET],
    );

    const { failure } = await outcome;
    expect(failure).toContain('refused with $GCP_TOKEN');
    expect(failure).not.toContain('ya29.secret-token-value');
  });

  test('Given a command secret whose command fails, when the job runs, then it never starts its harness, naming the variable and the exit code, never what it printed', async () => {
    const failing = { variable: 'GCP_TOKEN', command: 'ls /no-such-folder-of-a-token' };
    const { outcome, adapter } = await run(
      'console.log("never")',
      { commands: [], destinations: [], secrets: [failing] },
      [failing],
    );

    await expect(outcome).rejects.toThrow(
      /The command of \$GCP_TOKEN failed \(exit \d+\): run it yourself to sign in/,
    );
    await expect(outcome).rejects.not.toThrow('no-such-folder');
    expect(adapter.specs).toEqual([]);
  });

  test.each([
    ['a command that runs git', { commands: ['git push'], destinations: [], secrets: [] }],
    [
      'a command secret run by a shell',
      { commands: [], destinations: [], secrets: [{ variable: 'TOKEN', command: 'bash -c' }] },
    ],
    [
      'a command secret run by a versioned interpreter, by its path',
      {
        commands: [],
        destinations: [],
        secrets: [{ variable: 'TOKEN', command: '/usr/bin/Python3.12 -c' }],
      },
    ],
    [
      'a command that installs a package',
      { commands: ['pip3 install acme-tools'], destinations: [], secrets: [] },
    ],
    [
      'a command secret that sets a variable its harness reads',
      {
        commands: [],
        destinations: [],
        secrets: [{ variable: 'SCRIPT_ENDPOINT', command: 'op read endpoint' }],
      },
    ],
    [
      'a command secret that sets PATH',
      { commands: [], destinations: [], secrets: [{ variable: 'PATH', command: 'op read path' }] },
    ],
  ])(
    'Given %s, whatever the API sent, when the job runs, then the Runner refuses it before anything starts',
    async (_, memberPolicy) => {
      const { outcome, adapter } = await run('console.log("never")', memberPolicy);

      await expect(outcome).rejects.toThrow('Refused by the machine');
      expect(adapter.specs).toEqual([]);
    },
  );

  test('Given a command secret this machine has not confirmed, and no Runner app to ask, when the job runs, then its command never runs nor does its harness, the refusal naming how to confirm it (D160)', async () => {
    const { outcome, adapter } = await run('console.log("never")', {
      commands: [],
      destinations: [],
      secrets: [TOKEN_SECRET],
    });

    await expect(outcome).rejects.toThrow(
      /The command of \$GCP_TOKEN was not confirmed on this machine: .*npm run runner -- policy confirm --secret GCP_TOKEN/,
    );
    expect(adapter.specs).toEqual([]);
  });

  test('Given a confined session whose command this machine has not confirmed, when the job runs, then its sandbox lets nothing out and its log says so; once confirmed, the sandbox lets it out (D160)', async () => {
    const refused = await run(
      'console.log("done")',
      { commands: ['gcloud auth print-access-token'], destinations: [], secrets: [] },
      [],
      CONFINED,
    );
    await refused.outcome;
    expect(refused.adapter.specs[0]?.sandbox?.outsideCommands).toEqual([]);
    expect(refused.lines.map((line) => line.message)).toContain(
      "gcloud auth print-access-token stays in the sandbox: not confirmed on this machine (Tillerly Desktop not there to ask: confirm it with npm run runner -- policy confirm 'gcloud auth print-access-token')",
    );

    const confirmed = await run(
      'console.log("done")',
      { commands: ['gcloud auth print-access-token'], destinations: [], secrets: [] },
      [{ variable: null, command: 'gcloud auth print-access-token' }],
      CONFINED,
    );
    await confirmed.outcome;
    expect(confirmed.adapter.specs[0]?.sandbox?.outsideCommands).toEqual([
      'gcloud auth print-access-token',
    ]);
  });

  test('Given a Policy that gives nothing, when the job runs, then its harness starts as before', async () => {
    const { outcome, adapter } = await run('console.log("done")', NOTHING);

    await outcome;
    expect(adapter.specs).toHaveLength(1);
  });

  test('Given a job waiting for its machine’s confirmation, when the Runner shuts down, then it ends interrupted — never as a job its Runner refused — and no harness starts', async () => {
    const adapter = new ScriptHarnessAdapter('console.log("done")');
    const confirmations = machineConfirmationsOver(join(base, 'data'));
    confirmations.watching(true);
    const runner = localRunnerOver({
      adapter,
      reposRoot: join(base, 'repos'),
      dataDir: join(base, 'data'),
      confirmations,
    });
    const outcome = runner.run(
      jobWith(
        { commands: ['gcloud auth print-access-token'], destinations: [], secrets: [] },
        CONFINED,
      ),
      { log: () => undefined, init: () => undefined },
    );
    await firstValueFrom(confirmations.asking.pipe(filter((asking) => asking.length > 0)));

    await runner.beforeApplicationShutdown();

    await expect(outcome).resolves.toMatchObject({
      result: null,
      failureKind: 'interrupted',
      sessionId: null,
    });
    expect(adapter.specs).toEqual([]);
    expect(confirmations.asking.value).toEqual([]);
  });
});

describe('MemberPolicyUtils, OutsideCommandsUtils and RedactionUtils', () => {
  const policies = memberPolicyUtils();
  const outside = new OutsideCommandsUtils();
  const redaction = new RedactionUtils();

  test('Given a command by its path, when its program is read, then it is the path’s last part, in lower case, its version dropped', () => {
    expect(outside.programOf('/usr/local/bin/git status')).toBe('git');
    expect(outside.programOf('/usr/bin/Perl5.34 -e')).toBe('perl');
    expect(outside.programOf('pip3 install')).toBe('pip');
    expect(outside.programOf('gcloud auth print-access-token')).toBe('gcloud');
    expect(policies.argvOf('gcloud auth print-access-token')).toStrictEqual({
      file: 'gcloud',
      args: ['auth', 'print-access-token'],
    });
  });

  test.each([
    ['busybox sh', 'busybox never runs outside the sandbox, whatever a rule says'],
    ['nodejs x.js', 'nodejs never runs outside the sandbox, whatever a rule says'],
    ['caffeinate -i sh', 'caffeinate never runs outside the sandbox, whatever a rule says'],
    ['gh pr merge 1 --admin', 'gh never runs outside the sandbox, whatever a rule says'],
    [
      '/usr/libexec/git-core/git-receive-pack x',
      'git-receive-pack never runs outside the sandbox, whatever a rule says',
    ],
    [
      './run.sh --prod',
      "./run.sh, the repository's own code, never runs outside the sandbox, whatever a rule says",
    ],
    [
      'A=1 git push',
      'A=1 is no program: a command outside the sandbox begins with the program it runs',
    ],
    ['. run.sh', '. is no program: a command outside the sandbox begins with the program it runs'],
    ['source run.sh', 'source never runs outside the sandbox, whatever a rule says'],
    ['/usr/local/bin/aws s3 ls', null],
    ['gitleaks detect', null],
    ['irb', 'irb never runs outside the sandbox, whatever a rule says'],
    ['ipython', 'ipython never runs outside the sandbox, whatever a rule says'],
    ['nu -c ls', 'nu never runs outside the sandbox, whatever a rule says'],
    ['xonsh', 'xonsh never runs outside the sandbox, whatever a rule says'],
    ['tsx a.ts', 'tsx never runs outside the sandbox, whatever a rule says'],
    ['ts-node a.ts', 'ts-node never runs outside the sandbox, whatever a rule says'],
    ['pytest', 'pytest never runs outside the sandbox, whatever a rule says'],
    ['jest', 'jest never runs outside the sandbox, whatever a rule says'],
    ['vitest', 'vitest never runs outside the sandbox, whatever a rule says'],
    ['corepack enable', 'corepack never runs outside the sandbox, whatever a rule says'],
    ['ex', 'ex never runs outside the sandbox, whatever a rule says'],
    ['view a', 'view never runs outside the sandbox, whatever a rule says'],
    ['nano a', 'nano never runs outside the sandbox, whatever a rule says'],
    ['ftp host', 'ftp never runs outside the sandbox, whatever a rule says'],
    ['lftp host', 'lftp never runs outside the sandbox, whatever a rule says'],
    ['strace ls', 'strace never runs outside the sandbox, whatever a rule says'],
    ['dtrace -n x', 'dtrace never runs outside the sandbox, whatever a rule says'],
    ['unshare -r sh', 'unshare never runs outside the sandbox, whatever a rule says'],
    [
      'sandbox-exec -n no-network ls',
      'sandbox-exec never runs outside the sandbox, whatever a rule says',
    ],
    ['shortcuts run x', 'shortcuts never runs outside the sandbox, whatever a rule says'],
    [
      'security find-generic-password -w -s github.com',
      'security never runs outside the sandbox, whatever a rule says',
    ],
    ['ssh-keygen -y -f /tmp/k', 'ssh-keygen never runs outside the sandbox, whatever a rule says'],
    ['ssh-add -L', 'ssh-add never runs outside the sandbox, whatever a rule says'],
    ['gpg --export-secret-keys', 'gpg never runs outside the sandbox, whatever a rule says'],
    [
      '/tmp/run-me',
      '/tmp/run-me, in a folder a session or another program writes, never runs outside the sandbox, whatever a rule says',
    ],
    [
      '/Users/ada/.local/bin/deploy --prod',
      '/Users/ada/.local/bin/deploy, in a folder a session or another program writes, never runs outside the sandbox, whatever a rule says',
    ],
    ['/opt/homebrew/bin/gcloud auth list', null],
    [
      '/usr/../tmp/run-me',
      '/usr/../tmp/run-me, in a folder a session or another program writes, never runs outside the sandbox, whatever a rule says',
    ],
    [
      '/System/Volumes/Data/Users/ada/x',
      '/System/Volumes/Data/Users/ada/x, in a folder a session or another program writes, never runs outside the sandbox, whatever a rule says',
    ],
    [
      '/./TMP//run-me',
      '/./TMP//run-me, in a folder a session or another program writes, never runs outside the sandbox, whatever a rule says',
    ],
  ])(
    'Given the command %s, when the Runner checks it, then the refusal is %s (D153)',
    (command, refusal) => {
      expect(outside.refusalOf(command)).toBe(refusal);
    },
  );

  test('Given a job whose command secret reads a keychain and whose agent’s command does too, when the Runner checks it, then only the agent’s command refuses it (D224)', () => {
    expect(
      policies.refusalOf(
        {
          commands: [],
          destinations: [],
          secrets: [{ variable: 'TOKEN', command: 'op read token' }],
        },
        ['CLAUDE', 'ANTHROPIC_'],
      ),
    ).toBeNull();
    expect(
      policies.refusalOf({ commands: ['op read token'], destinations: [], secrets: [] }, [
        'CLAUDE',
        'ANTHROPIC_',
      ])?.message,
    ).toContain('op never runs outside the sandbox');
  });

  test.each(['op read op://vault/token', 'security find-generic-password -w -s ci'])(
    'Given %s, which reads a credential, when it is an agent’s command it is refused, and as a command secret’s it runs: reading a credential is what a secret is for',
    (command) => {
      expect(outside.refusalOf(command)).toBe(
        `${command.split(' ')[0]} never runs outside the sandbox, whatever a rule says`,
      );
      expect(outside.secretRefusalOf(command)).toBeNull();
    },
  );

  test('Given a shell, when it is a command secret’s command, then it is refused as an agent’s is', () => {
    expect(outside.secretRefusalOf('bash -c id')).toBe(
      'bash never runs outside the sandbox, whatever a rule says',
    );
  });

  test('Given a result whose summary and denied commands carry a value, when it is redacted, then each says its variable, never the value, and the rest is as printed', () => {
    const values = { GCP_TOKEN: 'ya29.secret-token-value' };

    expect(
      redaction.redactedResult(
        {
          type: 'result',
          isError: false,
          numTurns: 3,
          summary: 'Signed in with ya29.secret-token-value.',
          permissionDenials: ['curl -H "Bearer ya29.secret-token-value" https://acme.example'],
        },
        values,
      ),
    ).toStrictEqual({
      type: 'result',
      isError: false,
      subtype: undefined,
      durationMs: undefined,
      numTurns: 3,
      costUsd: undefined,
      summary: 'Signed in with $GCP_TOKEN.',
      permissionDenials: ['curl -H "Bearer $GCP_TOKEN" https://acme.example'],
    });
  });

  test('Given a value too short to be a token, when a line is redacted, then it is left: it would hide ordinary words', () => {
    expect(redaction.redact('the value is 1234', { PIN: '1234' })).toBe('the value is 1234');
    expect(redaction.redact('Bearer abcdef123456', { TOKEN: 'abcdef123456' })).toBe(
      'Bearer $TOKEN',
    );
  });
});
