import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { ConfirmationLine } from '../../src/protocol/control/control.types';
import type { AgentPolicy } from '../../src/protocol/harnesses/harnesses.types';
import type { MemberGrants } from '../../src/protocol/policies/policies.types';
import type { SessionGrants } from '../../src/sessions/sessions.interface';
import { permissionsOver } from '../permissions/permission-fixtures';
import {
  activeJobOf,
  cloneAt,
  CHECKOUT_REMOTE,
  jobOutputOf,
  machineConfirmationsOver,
  NO_GRANTS,
  READ_ONLY_POLICY,
  resolverJobOf,
  ScriptHarnessAdapter,
  sessionGrantsOf,
  sessionPartsOver,
} from './local-runner-fixtures';

// What a session runs outside its sandbox (D193): what its machine confirmed of its member's Policy
// (D160), its command secrets' values known before its Permission requests open (D153, D154), and
// those requests forgotten once its harness is over, whatever ended it.

let base: string;

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-session-grants-'));
  cloneAt(join(base, 'repos', 'checkout'), CHECKOUT_REMOTE);
});

afterEach(() => rm(base, { recursive: true, force: true }));

const TOKEN_SECRET = { variable: 'GCP_TOKEN', command: 'printf ya29.secret-token-value' };

// An agent's policy that asks its member beyond its job (D154).
const ASKING_POLICY: AgentPolicy = {
  files: 'read',
  shell: 'none',
  git: { access: 'none' },
  mcp: [{ server: 'runner', harnessName: null, tools: ['ask_permission'] }],
};

// The job of these grants and policy, on a machine that confirmed the lines given — a Runner app
// watching it, when the test says —, its grants handed to `use`: what its log was told, what its
// harness's output holds, its Permission requests and the machine's confirmations.
const granting = async (
  memberPolicy: MemberGrants,
  policy: AgentPolicy,
  confirmed: readonly ConfirmationLine[],
  use: (grants: SessionGrants) => Promise<string>,
  watched = false,
) => {
  const dataDir = join(base, 'data');
  const confirmations = machineConfirmationsOver(dataDir);
  for (const line of confirmed) {
    await confirmations.confirm(line);
  }
  confirmations.watching(watched);
  const permissions = permissionsOver(confirmations).requests;
  const adapter = new ScriptHarnessAdapter('');
  const parts = sessionPartsOver({
    adapter,
    reposRoot: join(base, 'repos'),
    dataDir,
    confirmations,
    permissions,
  });
  const job = resolverJobOf({ memberPolicy, policy });
  const area = await parts.checkout.resolve(job.workspace, new AbortController().signal);
  const output = jobOutputOf(job.logSeq);
  const told: string[] = [];
  const outcome = sessionGrantsOf(parts).within(
    {
      job,
      area,
      active: activeJobOf(),
      output,
      tell: (message) => told.push(message),
      // As LocalRunner redacts: by the values its output holds when the text is redacted.
      redact: (text) =>
        Object.entries(output.secretValues).reduce(
          (redacted, [variable, value]) => redacted.replaceAll(value, `$${variable}`),
          text,
        ),
      prompt: adapter,
    },
    use,
  );
  return { outcome, told, output, permissions, confirmations };
};

describe('SessionGrantsService.within: what a session runs outside its sandbox (D193)', () => {
  test('Given a confirmed command secret and a job granted ask_permission, when it is granted, then its value is in its harness’s output before its Permission requests open, its log names it by its variable, and the requests are held while it runs and forgotten after', async () => {
    const seen: string[] = [];
    const { outcome, told, output, permissions } = await granting(
      { commands: [], destinations: [], secrets: [TOKEN_SECRET] },
      ASKING_POLICY,
      [TOKEN_SECRET],
      (grants) => {
        seen.push(
          `${grants.asks}`,
          permissions.sessionOf('run-1').redact('ya29.secret-token-value'),
        );
        return Promise.resolve('done');
      },
    );

    await expect(outcome).resolves.toBe('done');
    expect(output.secretValues).toStrictEqual({ GCP_TOKEN: 'ya29.secret-token-value' });
    expect(told).toContain("$GCP_TOKEN filled by its member's command, run outside the sandbox");
    expect(seen).toStrictEqual(['true', '$GCP_TOKEN']);
    expect(() => permissions.sessionOf('run-1')).toThrow();
  });

  test('Given a command its machine confirmed and one it did not, when the job is granted, then only the confirmed one runs outside the sandbox, and a job not granted ask_permission asks nothing', async () => {
    const granted: SessionGrants[] = [];
    const { outcome } = await granting(
      {
        commands: ['gcloud auth print-access-token', 'aws sts get-caller-identity'],
        destinations: [],
        secrets: [],
      },
      READ_ONLY_POLICY,
      [{ variable: null, command: 'gcloud auth print-access-token' }],
      (grants) => {
        granted.push(grants);
        return Promise.resolve('done');
      },
    );

    await outcome;
    expect(granted[0]?.outsideCommands).toStrictEqual(['gcloud auth print-access-token']);
    expect(granted[0]?.asks).toBe(false);
  });

  test('Given a Runner app watching, when a job’s Policy runs a command its machine has not confirmed, then it is asked of the machine as a Policy’s line (D160)', async () => {
    const { outcome, confirmations } = await granting(
      { commands: ['gcloud auth print-access-token'], destinations: [], secrets: [] },
      READ_ONLY_POLICY,
      [],
      () => Promise.resolve('done'),
      true,
    );
    await vi.waitFor(() => expect(confirmations.asking.value).toHaveLength(1));

    expect(confirmations.asking.value[0]?.reason).toBe('policy');
    confirmations.answer({ id: confirmations.asking.value[0]?.id ?? '', confirmed: true });
    await expect(outcome).resolves.toBe('done');
  });

  test('Given a session whose harness failed, when its grants end, then its Permission requests are forgotten all the same', async () => {
    const { outcome, permissions } = await granting(NO_GRANTS, ASKING_POLICY, [], () =>
      Promise.reject(new Error('the harness could not start')),
    );

    await expect(outcome).rejects.toThrow('the harness could not start');
    expect(() => permissions.sessionOf('run-1')).toThrow();
  });
});
