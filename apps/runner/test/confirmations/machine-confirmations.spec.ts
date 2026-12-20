import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { firstValueFrom, filter } from 'rxjs';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { ConfirmationRequest } from '../../src/confirmations/confirmations.interface';
import type { ConfirmationLine } from '../../src/protocol/control/control.types';
import type { MachineConfirmationsService } from '../../src/confirmations/machine-confirmations.service';
import { PolicyCommandsService } from '../../src/confirmations/policy-commands.service';
import { ConfirmationLinesUtils } from '../../src/confirmations/utils/confirmation-lines.utils';
import type { MemberGrants } from '../../src/protocol/policies/policies.types';
import { machineConfirmationsOver } from '../sessions/local-runner-fixtures';
import { MachineKeyService } from '../../src/confirmations/machine-key.service';
import { MachineKeyUnreadable } from '../../src/confirmations/confirmations.errors';
import type { RunnerConfig } from '../../src/config/config.interface';

// The Machine confirmations (D160): what a job may run outside the sandbox once its machine answered
// for the lines it has not confirmed — asked of the Runner app watching, refused at once with none —,
// kept in the data folder under the pairing, never a refusal.

const COMMAND = 'gcloud auth print-access-token';
const SECRET = { variable: 'GCP_TOKEN', command: 'gcloud auth print-access-token --quiet' };

let dataDir: string;
let confirmations: MachineConfirmationsService;
let told: string[];

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'tl-confirmations-'));
  confirmations = machineConfirmationsOver(dataDir);
  told = [];
});

afterEach(() => rm(dataDir, { recursive: true, force: true }));

const grantsOf = (commands: string[], secrets: MemberGrants['secrets'] = []): MemberGrants => ({
  commands,
  destinations: [{ host: 'localhost', port: 5432 }],
  secrets,
});

const requestOf = (
  grants: MemberGrants,
  signal = new AbortController().signal,
  timeoutMs = 60_000,
): ConfirmationRequest => ({
  runId: 'run-1',
  tickets: ['ACME-143'],
  grants,
  reason: 'policy',
  signal,
  timeoutMs,
  tell: (message) => told.push(message),
});

// The job the Runner app is asked about, once it is.
const askedNow = () =>
  firstValueFrom(confirmations.asking.pipe(filter((asking) => asking.length > 0)));

const linesConfirmed = (): ConfirmationLine[] =>
  confirmations.confirmed().map(({ variable, command }) => ({ variable, command }));

describe('MachineConfirmationsService (D160)', () => {
  test('Given a Policy with nothing outside the sandbox, when a job starts, then nothing is asked and its grants are as given', async () => {
    confirmations.watching(true);

    const machine = await confirmations.grantsOf(requestOf(grantsOf([])));

    expect(machine).toStrictEqual({ grants: grantsOf([]), waitedMs: 0 });
    expect(confirmations.asking.value).toEqual([]);
  });

  test('Given no Runner app watching, when a job runs a command this machine has not confirmed, then it stays in the sandbox at once, its log saying how to confirm it from a terminal; its destinations are kept', async () => {
    const machine = await confirmations.grantsOf(requestOf(grantsOf([COMMAND])));

    expect(machine.grants).toStrictEqual(grantsOf([]));
    expect(told).toEqual([
      `${COMMAND} stays in the sandbox: not confirmed on this machine (Tillerly Desktop not there to ask: confirm it with npm run runner -- policy confirm '${COMMAND}')`,
    ]);
  });

  test('Given no Runner app watching, when a job has a command secret this machine has not confirmed, then the run ends before its harness, naming the command that confirms it', async () => {
    await expect(confirmations.grantsOf(requestOf(grantsOf([], [SECRET])))).rejects.toThrow(
      `The command of $GCP_TOKEN was not confirmed on this machine: confirm it in Tillerly Desktop, or with npm run runner -- policy confirm --secret GCP_TOKEN '${SECRET.command}'`,
    );
  });

  test('Given an installed Runner, on no PATH, with no Runner app watching, when a job runs a command or a command secret not confirmed, then it says to open Tillerly Desktop and names no command of a terminal', async () => {
    const installed = machineConfirmationsOver(dataDir, 'application');

    await installed.grantsOf(requestOf(grantsOf([COMMAND])));
    const refused = installed.grantsOf(requestOf(grantsOf([], [SECRET])));

    await expect(refused).rejects.toThrow(
      'The command of $GCP_TOKEN was not confirmed on this machine: open Tillerly Desktop and start the session again, and it asks you',
    );
    expect(told).toEqual([
      `${COMMAND} stays in the sandbox: not confirmed on this machine (Tillerly Desktop not there to ask: open it, then start the session again)`,
    ]);
  });

  test('Given a Runner app watching, when it confirms a job’s lines, then the job runs them, they are kept, and the next job asks nothing', async () => {
    confirmations.watching(true);
    const granted = confirmations.grantsOf(requestOf(grantsOf([COMMAND], [SECRET])));
    const [asked] = await askedNow();
    expect(asked).toMatchObject({
      runId: 'run-1',
      tickets: ['ACME-143'],
      lines: [{ variable: null, command: COMMAND }, SECRET],
      reason: 'policy',
    });

    confirmations.answer({ id: asked.id, confirmed: true });

    expect((await granted).grants).toStrictEqual(grantsOf([COMMAND], [SECRET]));
    expect(confirmations.asking.value).toEqual([]);
    expect(linesConfirmed()).toEqual([{ variable: null, command: COMMAND }, SECRET]);
    const next = await confirmations.grantsOf(requestOf(grantsOf([COMMAND], [SECRET])));
    expect(next).toStrictEqual({ grants: grantsOf([COMMAND], [SECRET]), waitedMs: 0 });
  });

  test('Given a Runner app watching, when it refuses a job’s command, then the command stays in the sandbox, nothing is kept of the refusal, and the next job asks again', async () => {
    confirmations.watching(true);
    const granted = confirmations.grantsOf(requestOf(grantsOf([COMMAND])));
    const [asked] = await askedNow();

    confirmations.answer({ id: asked.id, confirmed: false });

    expect((await granted).grants.commands).toEqual([]);
    expect(told).toEqual([
      `${COMMAND} stays in the sandbox: not confirmed on this machine (refused in Tillerly Desktop)`,
    ]);
    expect(linesConfirmed()).toEqual([]);
    const again = confirmations.grantsOf(requestOf(grantsOf([COMMAND])));
    const [askedAgain] = await askedNow();
    confirmations.answer({ id: askedAgain.id, confirmed: false });
    await again;
  });

  test('Given a command confirmed, when the API sends it with another argument, then it is a line this machine has not confirmed: asked again', async () => {
    await confirmations.confirm({ variable: null, command: COMMAND });

    const machine = await confirmations.grantsOf(
      requestOf(grantsOf([`${COMMAND} --project acme`])),
    );

    expect(machine.grants.commands).toEqual([]);
  });

  test('Given lines confirmed, when the machine is paired again, then none is: a confirmation belongs to its pairing', async () => {
    await confirmations.confirm({ variable: null, command: COMMAND });
    await writeFile(
      join(dataDir, 'runner', 'credentials.json'),
      JSON.stringify({
        url: 'http://127.0.0.1:4100',
        token: 'another-token-of-another-pairing-0123456',
      }),
    );

    expect(confirmations.confirmed()).toEqual([]);
  });

  test('Given a job waiting, when the session is stopped, then it ends refused, and the Runner app is no longer asked', async () => {
    confirmations.watching(true);
    const stopping = new AbortController();
    const granted = confirmations.grantsOf(requestOf(grantsOf([COMMAND]), stopping.signal));
    await askedNow();

    stopping.abort();

    await expect(granted).rejects.toThrow('Stopped while it waited for its machine');
    expect(confirmations.asking.value).toEqual([]);
  });

  test('Given a job waiting, when the Runner app stops watching, then it is answered at once as with no app to ask: its command stays in the sandbox, its log saying how to confirm it from a terminal', async () => {
    confirmations.watching(true);
    const granted = confirmations.grantsOf(requestOf(grantsOf([COMMAND])));
    await askedNow();

    confirmations.watching(false);

    expect((await granted).grants.commands).toEqual([]);
    expect(told).toEqual([
      `${COMMAND} stays in the sandbox: not confirmed on this machine (Tillerly Desktop not there to ask: confirm it with npm run runner -- policy confirm '${COMMAND}')`,
    ]);
    expect(confirmations.asking.value).toEqual([]);
  });

  test('Given a job waiting with a line confirmed before, when that line is removed while it waits and the rest is confirmed, then the line removed is not let out for this job either', async () => {
    const kubectl = 'kubectl get pods';
    await confirmations.confirm({ variable: null, command: kubectl });
    confirmations.watching(true);
    const granted = confirmations.grantsOf(requestOf(grantsOf([kubectl, COMMAND])));
    const [asked] = await askedNow();

    await confirmations.forget(confirmations.confirmed()[0].id);
    confirmations.answer({ id: asked.id, confirmed: true });

    expect((await granted).grants.commands).toEqual([COMMAND]);
    expect(told).toEqual([
      `${kubectl} stays in the sandbox: not confirmed on this machine (refused in Tillerly Desktop)`,
    ]);
  });

  test('Given a job waiting with a command secret confirmed before, when the secret is removed while it waits, then the run ends before its harness, as with a secret refused', async () => {
    await confirmations.confirm(SECRET);
    confirmations.watching(true);
    const granted = confirmations.grantsOf(requestOf(grantsOf([COMMAND], [SECRET])));
    const [asked] = await askedNow();

    await confirmations.forget(confirmations.confirmed()[0].id);
    confirmations.answer({ id: asked.id, confirmed: true });

    await expect(granted).rejects.toThrow('The command of $GCP_TOKEN was not confirmed');
  });

  test('Given a job waiting, when nobody answers within the session’s timeout, then it ends refused, naming the wait', async () => {
    confirmations.watching(true);

    await expect(
      confirmations.grantsOf(requestOf(grantsOf([COMMAND]), new AbortController().signal, 30)),
    ).rejects.toThrow('Nobody confirmed on this machine');
    expect(confirmations.asking.value).toEqual([]);
  });

  test('Given two jobs asking at once, when both are confirmed, then both are kept — one write after the other', async () => {
    confirmations.watching(true);
    const first = confirmations.grantsOf(requestOf(grantsOf([COMMAND])));
    const second = confirmations.grantsOf(requestOf(grantsOf(['op read token'])));
    const asking = await firstValueFrom(
      confirmations.asking.pipe(filter((jobs) => jobs.length === 2)),
    );

    asking.forEach((job) => confirmations.answer({ id: job.id, confirmed: true }));
    await Promise.allSettled([first, second]);

    expect(linesConfirmed()).toEqual([
      { variable: null, command: COMMAND },
      { variable: null, command: 'op read token' },
    ]);
  });

  test('Given an answer to no job, or a line it does not keep removed, then each is refused', async () => {
    expect(() => confirmations.answer({ id: 'none', confirmed: true })).toThrow(
      'No session waits for the confirmation none',
    );
    await expect(confirmations.forget('none')).rejects.toThrow(
      'This machine keeps no confirmation none',
    );
  });

  test('Given a line confirmed, when it is removed, then the next job that runs it asks again', async () => {
    await confirmations.confirm({ variable: null, command: COMMAND });
    const [kept] = confirmations.confirmed();

    await confirmations.forget(kept.id);

    expect(confirmations.confirmed()).toEqual([]);
  });

  test('Given a machine not paired, when a line is confirmed from a terminal, then it is refused: a confirmation belongs to a pairing', async () => {
    await rm(join(dataDir, 'runner', 'credentials.json'));

    await expect(confirmations.confirm({ variable: null, command: COMMAND })).rejects.toThrow(
      'This machine is not paired',
    );
  });

  test('Given tillerly-runner policy confirm --secret, when it runs, then the line is kept and the terminal says it', async () => {
    const policy = new PolicyCommandsService(confirmations, new ConfirmationLinesUtils());

    const said = await policy.run({
      positionals: ['policy', 'confirm', SECRET.command],
      secret: SECRET.variable,
    });

    expect(said).toEqual([`Confirmed on this machine: ${SECRET.command} fills $GCP_TOKEN`]);
    expect(linesConfirmed()).toEqual([SECRET]);
  });
});

describe('ConfirmationLinesUtils', () => {
  const lines = new ConfirmationLinesUtils();
  const KEY = Buffer.alloc(32, 7);
  const CREDENTIALS = { url: 'http://127.0.0.1:4100', token: 'tok-one-0123456789' };

  test('Given credentials, when the pairing is fingerprinted, then the fingerprint holds neither the token nor the URL, and another token gives another', () => {
    const one = lines.pairingOf(CREDENTIALS, KEY);

    expect(one).not.toContain('tok-one');
    expect(one).not.toContain('127.0.0.1');
    expect(lines.pairingOf({ url: CREDENTIALS.url, token: 'tok-two-0123456789' }, KEY)).not.toBe(
      one,
    );
  });

  test('Given the same credentials, when another machine fingerprints them, then its pairing is another: whoever knows the URL and the token — the control plane — cannot write it (D176)', () => {
    expect(lines.pairingOf(CREDENTIALS, Buffer.alloc(32, 8))).not.toBe(
      lines.pairingOf(CREDENTIALS, KEY),
    );
    expect(lines.pairingOf(CREDENTIALS, KEY)).not.toBe(
      createHash('sha256').update(`${CREDENTIALS.url}\n${CREDENTIALS.token}`).digest('hex'),
    );
  });

  test('Given lines confirmed twice in one answer, when they are kept, then each is kept once', () => {
    const file = lines.withConfirmed(
      [],
      'pairing',
      [
        { variable: null, command: COMMAND },
        { variable: null, command: COMMAND },
      ],
      new Date('2026-11-21T10:00:00.000Z'),
      () => 'id-1',
    );

    expect(file).toStrictEqual({
      pairing: 'pairing',
      confirmed: [
        { id: 'id-1', variable: null, command: COMMAND, confirmedAt: '2026-11-21T10:00:00.000Z' },
      ],
    });
  });
});

describe('MachineKeyService: a secret of the machine in a confirmation’s pairing (D176)', () => {
  const keyIn = (path: string): MachineKeyService =>
    new MachineKeyService({ machineKeyPath: path } as RunnerConfig, new ConfirmationLinesUtils());

  test('Given no key yet, when it is first read, then 32 random bytes are made, the user’s only, in a folder of the user’s only, and read the same by another process', async () => {
    const path = join(dataDir, 'fresh', 'runner', 'machine.key');

    const key = keyIn(path).read();

    expect(key).toHaveLength(32);
    expect((await stat(path)).mode & 0o777).toBe(0o600);
    expect((await stat(join(dataDir, 'fresh', 'runner'))).mode & 0o777).toBe(0o700);
    expect(keyIn(path).read().equals(key)).toBe(true);
  });

  test('Given a key file that is not 32 bytes, when it is read, then it is refused and never replaced', async () => {
    const path = join(dataDir, 'runner', 'machine.key');
    await writeFile(path, 'short');

    expect(() => keyIn(path).read()).toThrow(MachineKeyUnreadable);
  });

  test('Given lines confirmed under the pairing of before the key — a SHA-256 of the URL and the token, which the control plane could write —, when a job asks, then none of them is confirmed: asked again, once', async () => {
    const credentials = JSON.parse(
      await readFile(join(dataDir, 'runner', 'credentials.json'), 'utf8'),
    ) as { url: string; token: string };
    await writeFile(
      join(dataDir, 'runner', 'confirmations.json'),
      JSON.stringify({
        pairing: createHash('sha256')
          .update(`${credentials.url}\n${credentials.token}`)
          .digest('hex'),
        confirmed: [
          { id: 'id-1', variable: null, command: COMMAND, confirmedAt: '2026-11-21T10:00:00.000Z' },
        ],
      }),
    );

    expect(linesConfirmed()).toEqual([]);
  });
});
