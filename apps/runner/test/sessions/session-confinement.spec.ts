import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { EgressService } from '../../src/egress/egress.service';
import { OutsideImportsApproved } from '../../src/harnesses/claude/claude.errors';
import type { AgentPolicy } from '../../src/protocol/harnesses/harnesses.types';
import { RUN_TMP_PREFIX } from '../../src/sessions/sessions.constants';
import { LinkToUnreadFile } from '../../src/sessions/sessions.errors';
import type { SessionConfinement, SessionGrants } from '../../src/sessions/sessions.interface';
import {
  cloneAt,
  CHECKOUT_REMOTE,
  CONFINED_POLICY,
  READ_ONLY_POLICY,
  resolverJobOf,
  ScriptHarnessAdapter,
  sessionConfinementOf,
  sessionPartsOver,
} from './local-runner-fixtures';

// A session's confinement on this machine (D193): its sandbox — its slot's tickets, its run's TMPDIR
// and the caches writable, never the home, the code hosts never reached — and its one table of rules;
// the three refusals before its harness (a link to what it may not read, its harness's own state);
// and its proxy closed once its harness is over, refused or not (D133, D176).

let base: string;
let project: string;

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-session-confinement-'));
  project = join(base, 'repos', 'checkout');
  cloneAt(project, CHECKOUT_REMOTE);
});

afterEach(() => {
  vi.restoreAllMocks();
  return rm(base, { recursive: true, force: true });
});

// What a session runs outside its sandbox: nothing, and it asks nothing.
const NOTHING_GRANTED: SessionGrants = {
  outsideCommands: [],
  asks: false,
  askDestination: () => Promise.resolve({ allowed: false, message: 'never asked' }),
};

const TMP_DIR = (): string => join(`${join(base, 'data')}-tmp`, `${RUN_TMP_PREFIX}run-1`);

// The job of this policy confined in the working area its checkout resolves, and what its start was
// handed: none when a refusal came first.
const confine = async (adapter: ScriptHarnessAdapter, policy: AgentPolicy) => {
  const parts = sessionPartsOver({
    adapter,
    reposRoot: join(base, 'repos'),
    dataDir: join(base, 'data'),
  });
  const job = resolverJobOf({ policy });
  const area = await parts.checkout.resolve(job.workspace, new AbortController().signal);
  const confined: SessionConfinement[] = [];
  const outcome = sessionConfinementOf(parts).within(
    { job, area, adapter, tmpDir: TMP_DIR(), grants: NOTHING_GRANTED, tell: () => undefined },
    (confinement) => {
      confined.push(confinement);
      return Promise.resolve(null);
    },
  );
  return { outcome, confined };
};

describe('SessionConfinementService.within: what confines a session (D193)', () => {
  test("Given a job whose actor's commands are confined, when it is confined, then its sandbox makes its slot's tickets, its run's TMPDIR and the caches writable, never the home, reaches no code host, and its rules keep its tickets' configuration, hooks and commondir and the other slots' tickets unwritable", async () => {
    const { outcome, confined } = await confine(
      new ScriptHarnessAdapter("console.log('result')"),
      CONFINED_POLICY,
    );

    await expect(outcome).resolves.toMatchObject({ failure: null });
    const writable = confined[0]?.sandbox?.writable ?? [];
    expect(writable.slice(0, 2)).toStrictEqual([
      join(base, 'repos', 'checkout.tickets', 'slot-1'),
      TMP_DIR(),
    ]);
    expect(writable).toContain(join(homedir(), '.npm', '_cacache'));
    expect(writable).not.toContain(join(homedir(), '.npm'));
    expect(writable).not.toContain(homedir());
    // The code hosts, whatever the job's hosts say.
    expect(confined[0]?.sandbox?.unreachable).toEqual(
      expect.arrayContaining(['github.com', 'gitlab.com', 'bitbucket.org', 'ssh.github.com']),
    );
    // Its harness's own login, never read.
    expect(confined[0]?.denials).toContainEqual({
      access: 'read',
      scope: 'path',
      target: join(homedir(), '.script', 'login.json'),
    });
    expect(confined[0]?.denials).toEqual(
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
  });

  test('Given a job whose actor runs no command, when it is confined, then it has no sandbox, its rules all the same, and its proxy reports no destination', async () => {
    const { outcome, confined } = await confine(
      new ScriptHarnessAdapter("console.log('result')"),
      READ_ONLY_POLICY,
    );

    await expect(outcome).resolves.toStrictEqual({
      failure: null,
      sandbox: { mode: 'none', destinations: [], otherDestinations: 0 },
    });
    expect(confined[0]?.sandbox).toBeNull();
    expect(confined[0]?.denials).toContainEqual({
      access: 'read',
      scope: 'path',
      target: join(homedir(), '.ssh'),
    });
  });

  test('Given a repository whose docs/setup.md is a link to its .env, when its job is confined, then it is refused naming the link before its harness, its proxy closed: a CLAUDE.md importing it would load the secret (D176)', async () => {
    await writeFile(join(project, '.env'), 'TOKEN=decoy');
    await mkdir(join(project, 'docs'));
    await symlink(join(project, '.env'), join(project, 'docs', 'setup.md'));
    const closed = vi.spyOn(EgressService.prototype, 'close');

    const { outcome, confined } = await confine(
      new ScriptHarnessAdapter("console.log('result')"),
      READ_ONLY_POLICY,
    );

    await expect(outcome).rejects.toThrow(LinkToUnreadFile);
    await expect(outcome).rejects.toThrow(join(project, 'docs', 'setup.md'));
    expect(confined).toStrictEqual([]);
    expect(closed).toHaveBeenCalledWith('run-1');
  });

  test("Given a harness whose own state refuses the session's folders, when its job is confined, then it is refused before its harness (D176)", async () => {
    const adapter = new ScriptHarnessAdapter("console.log('result')");
    adapter.startRefusal = new OutsideImportsApproved(project, '/home/acme/.claude.json');

    const { outcome, confined } = await confine(adapter, READ_ONLY_POLICY);

    await expect(outcome).rejects.toThrow(OutsideImportsApproved);
    expect(confined).toStrictEqual([]);
  });

  test('Given a repository whose link lands on a file it may read, when its job is confined, then its harness starts', async () => {
    await writeFile(join(project, 'README.md'), '# checkout');
    await symlink(join(project, 'README.md'), join(project, 'CLAUDE.md'));

    const { outcome, confined } = await confine(
      new ScriptHarnessAdapter("console.log('result')"),
      READ_ONLY_POLICY,
    );

    await expect(outcome).resolves.toMatchObject({ failure: null });
    expect(confined).toHaveLength(1);
  });
});
