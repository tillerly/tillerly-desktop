import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { RUNNER_CONNECTING_MS } from '../../src/runners/runners.constants';
import type { RunnerLinkFixture } from '../runners/runner-owners-fixtures';
import type { RunnersService } from '../../src/runners/runners.service';
import { RunnerOnAnotherMachine } from '../../src/runners/runners.errors';
import type { PairingClaimAnswer } from '@tillerly/runner/protocol/runners/runners.types';
import type { OwnerRef, SignedInUser } from '../../src/tenancy/tenancy.interface';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import { addMember, developer, migratedDatabase, runnersOver, type TestDatabase } from './database';
import { personalTenantOf } from './tenant-rows';
import { PAIRING_IDLE_MS } from '@tillerly/runner/protocol/runners/runners.constants';
import { RUNNER_PROTOCOL_VERSION } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { runnerHelloBodySchema } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.validators';

// Pairing a person's Runner, through RunnersService over a migrated PostgreSQL database (D54, D75,
// D175): the Runner asks and prints a code, its person approves the code, the Runner claims its token.
// One Runner per person, serving every tenant of theirs; a second machine asks.

let db: TestDatabase;
let runners: RunnersService;
let link: RunnerLinkFixture;
let bea: OwnerRef;
let beaUser: SignedInUser;
// The development seed's person in their own tenant (D174): the same person, the same Runner.
let alone: OwnerRef;
const revoked: string[] = [];
const developerUser: SignedInUser = { userId: DEVELOPMENT_SEED.userId };

beforeAll(async () => {
  db = await migratedDatabase();
  ({ runners, link } = runnersOver(db));
  runners.revocations.subscribe((userId) => revoked.push(userId));
  bea = { tenantId: developer.tenantId, memberId: await addMember(db.prisma, 'pairing-bea') };
  beaUser = await db.prisma.member.findUniqueOrThrow({
    where: { id: bea.memberId },
    select: { userId: true },
  });
  const personal = await personalTenantOf(db.prisma, DEVELOPMENT_SEED.userId);
  alone = {
    tenantId: personal,
    memberId: (
      await db.prisma.member.findFirstOrThrow({
        where: { tenantId: personal },
        select: { id: true },
      })
    ).id,
  };
}, 60_000);

afterAll(() => db.close());

beforeEach(async () => {
  await db.prisma.runnerPairing.deleteMany();
  await db.prisma.runner.deleteMany();
  await db.prisma.run.deleteMany();
  revoked.length = 0;
});

const MACHINE = 'dora-laptop';

const tokenOf = (answer: PairingClaimAnswer): string => {
  expect(answer.status).toBe('paired');
  return answer.status === 'paired' ? answer.token : '';
};

// A Runner asking, approved by its person — replacing the one of their other machine —, claiming its
// token: the token.
const paired = async (user: SignedInUser = developerUser, name = MACHINE): Promise<string> => {
  const { code, secret } = await runners.requestPairing({ name });
  await runners.pair(user, { code, replace: true });
  return tokenOf(await runners.claimPairing({ secret }));
};

describe('A Runner asks, its member approves, the Runner claims its token (D75)', () => {
  test("Given a Runner asking to be paired, when its pairing is stored, then neither its code nor its secret is kept in the clear, its link is the dashboard's Settings › This machine with the code, and it lasts while the Runner asks", async () => {
    const before = Date.now();
    const { code, secret, approveUrl } = await runners.requestPairing({ name: MACHINE });

    const row = await db.prisma.runnerPairing.findFirstOrThrow();
    expect(JSON.stringify(row)).not.toContain(code.replace('-', ''));
    expect(JSON.stringify(row)).not.toContain(secret);
    expect(approveUrl).toBe(`http://127.0.0.1:5173/settings/runner?code=${code}`);
    expect(row.expiresAt.getTime() - before).toBeGreaterThanOrEqual(PAIRING_IDLE_MS - 1_000);
    expect(row.expiresAt.getTime() - before).toBeLessThanOrEqual(PAIRING_IDLE_MS + 1_000);
  });

  test('Given a Runner asking, when it asks before its member approved, then it is told to wait, and its asking keeps the code valid', async () => {
    const { code, secret } = await runners.requestPairing({ name: MACHINE });
    await db.prisma.runnerPairing.updateMany({ data: { expiresAt: new Date(Date.now() + 5_000) } });

    await expect(runners.claimPairing({ secret })).resolves.toEqual({ status: 'pending' });

    const row = await db.prisma.runnerPairing.findFirstOrThrow();
    expect(row.expiresAt.getTime() - Date.now()).toBeGreaterThan(PAIRING_IDLE_MS - 1_000);
    await expect(runners.pair(developerUser, { code, replace: false })).resolves.toMatchObject({
      runner: { name: MACHINE, online: false },
    });
  });

  test('Given a code approved, when the Runner asks, then it is given a token once, which names its member and is kept only hashed; the pairing is gone, and neither the code nor the secret works again', async () => {
    const { code, secret } = await runners.requestPairing({ name: MACHINE });
    await runners.pair(developerUser, {
      code: code.toLowerCase().replace('-', ' '),
      replace: false,
    });

    const answer = await runners.claimPairing({ secret });

    expect(answer).toMatchObject({
      status: 'paired',
      memberName: 'developer@localhost',
      personName: 'developer@localhost',
    });
    const token = tokenOf(answer);
    await expect(runners.authenticate(token)).resolves.toMatchObject(developerUser);
    const row = await db.prisma.runner.findFirstOrThrow({
      where: { userId: developerUser.userId },
    });
    expect(row).toMatchObject({ name: MACHINE, revokedAt: null });
    expect(row.tokenHash).not.toBe(token);
    expect(await db.prisma.runnerPairing.count()).toBe(0);
    await expect(runners.claimPairing({ secret })).rejects.toMatchObject({
      code: 'PAIRING_EXPIRED',
    });
    await expect(runners.pair(beaUser, { code, replace: false })).rejects.toMatchObject({
      code: 'PAIRING_CODE_REFUSED',
    });
  });

  test('Given a pairing no Runner asked about for a while, when its code is approved or its secret asks, then both are refused; the next Runner asking sweeps it', async () => {
    const { code, secret } = await runners.requestPairing({ name: MACHINE });
    await db.prisma.runnerPairing.updateMany({ data: { expiresAt: new Date(Date.now() - 1) } });

    await expect(runners.pair(developerUser, { code, replace: false })).rejects.toMatchObject({
      code: 'PAIRING_CODE_REFUSED',
    });
    await expect(runners.claimPairing({ secret })).rejects.toMatchObject({
      code: 'PAIRING_EXPIRED',
    });
    await runners.requestPairing({ name: 'another' });
    expect(await db.prisma.runnerPairing.findMany({ select: { name: true } })).toEqual([
      { name: 'another' },
    ]);
    expect(await db.prisma.runner.count()).toBe(0);
  });

  test('Given a code that cannot be one, or that no Runner printed, when it is approved, then it is refused alike, and nothing is written', async () => {
    await runners.requestPairing({ name: MACHINE });

    await expect(
      runners.pair(developerUser, { code: 'hello', replace: false }),
    ).rejects.toMatchObject({
      code: 'PAIRING_CODE_REFUSED',
    });
    await expect(
      runners.pair(developerUser, { code: '0000-0000', replace: false }),
    ).rejects.toMatchObject({
      code: 'PAIRING_CODE_REFUSED',
    });
    expect(await db.prisma.runner.count()).toBe(0);
    expect(revoked).toEqual([]);
  });

  test('Given two people approving one code at once, when both commit, then one Runner is made and the other is refused', async () => {
    const { code } = await runners.requestPairing({ name: MACHINE });

    const outcomes = await Promise.allSettled([
      runners.pair(developerUser, { code, replace: false }),
      runners.pair(beaUser, { code, replace: false }),
    ]);

    expect(outcomes.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(outcomes.find(({ status }) => status === 'rejected')).toMatchObject({
      reason: { code: 'PAIRING_CODE_REFUSED' },
    });
    expect(await db.prisma.runner.count()).toBe(1);
  });

  test('Given a Runner approved, when its member revokes it before it claims its token, then its asking is refused PAIRING_EXPIRED and it gets no token', async () => {
    const { code, secret } = await runners.requestPairing({ name: MACHINE });
    await runners.pair(developerUser, { code, replace: false });

    await runners.revoke(developerUser);

    await expect(runners.claimPairing({ secret })).rejects.toMatchObject({
      code: 'PAIRING_EXPIRED',
    });
    expect(await db.prisma.runner.findFirstOrThrow()).toMatchObject({ tokenHash: null });
  });
});

describe('One Runner per person, revocable (D6)', () => {
  test('Given a person with a Runner, when they pair another one replacing it, then the first is revoked in the same write, its token refused RUNNER_REVOKED, and the revocation announced; their first pairing announced none', async () => {
    const first = await paired(developerUser, 'first');
    const afterFirst = [...revoked];

    const second = await paired(developerUser, 'second');

    await expect(runners.authenticate(first)).rejects.toMatchObject({
      code: 'RUNNER_REVOKED',
    });
    await expect(runners.authenticate(second)).resolves.toMatchObject(developerUser);
    expect(afterFirst).toEqual([]);
    expect(revoked).toEqual([developerUser.userId]);
    expect((await runners.mine(developerUser)).runner).toMatchObject({ name: 'second' });
  });

  test("Given two people, when each pairs a Runner, then each has their own, and one's revocation leaves the other's", async () => {
    const mine = await paired(developerUser);
    const beas = await paired(beaUser, 'bea-laptop');

    await runners.revoke(beaUser);

    await expect(runners.authenticate(mine)).resolves.toMatchObject(developerUser);
    await expect(runners.authenticate(beas)).rejects.toMatchObject({
      code: 'RUNNER_REVOKED',
    });
    expect((await runners.mine(beaUser)).runner).toBeNull();
  });

  test('Given a person with no Runner, when they revoke, then it is refused NO_RUNNER_PAIRED; a token no Runner has is refused RUNNER_NOT_PAIRED', async () => {
    await expect(runners.revoke(developerUser)).rejects.toMatchObject({ code: 'NO_RUNNER_PAIRED' });
    await expect(runners.authenticate('x'.repeat(43))).rejects.toMatchObject({
      code: 'RUNNER_NOT_PAIRED',
    });
    expect(revoked).toEqual([]);
  });

  test('Given PostgreSQL, when a second Runner not revoked is written for one person, or a pairing linked to a Runner another pairing has, then it is refused (runners_one_paired_per_user)', async () => {
    const row = (n: number, revokedAt: Date | null = null) => ({
      userId: developerUser.userId,
      name: `machine-${n}`,
      pairedAt: new Date(),
      tokenHash: `hash-${n}`,
      revokedAt,
    });
    const { id } = await db.prisma.runner.create({ data: row(1) });
    await db.prisma.runner.create({ data: row(2, new Date()) });
    const pairing = (n: number) => ({
      codeHash: `code-${n}`,
      secretHash: `secret-${n}`,
      name: 'machine',
      expiresAt: new Date(Date.now() + 60_000),
      runnerId: id,
    });
    await db.prisma.runnerPairing.create({ data: pairing(1) });

    await expect(db.prisma.runner.create({ data: row(3) })).rejects.toThrow();
    await expect(db.prisma.runnerPairing.create({ data: pairing(2) })).rejects.toThrow();
  });
});

describe('Settings › This machine, and why a session waits', () => {
  test("Given a person's Runner paired, when it connects and leaves, then the page says it online, then offline, with the sessions it runs; a colleague's Runner never seen is connecting for its minute, then offline, each waiting reason naming the member and the machine", async () => {
    await paired(beaUser, 'bea-laptop');
    const runner = await runners.authenticate(await paired(developerUser));
    await db.prisma.run.create({
      data: {
        tenantId: developer.tenantId,
        memberId: developer.memberId,
        actorId: (
          await db.prisma.actor.create({
            data: { type: 'resolver', name: 'R', description: '' },
            select: { id: true },
          })
        ).id,
        slot: 1,
        trigger: 'manual',
        status: 'running',
      },
    });

    link.arrive(runner);
    const online = await runners.mine(developerUser);
    const reasonOnline = await runners.waitOf(developer);
    link.leave(runner);

    expect(online).toEqual({
      runner: expect.objectContaining({ name: MACHINE, online: true, runningSessions: 1 }),
      paused: false,
      controlPlaneUrl: 'http://127.0.0.1:4100',
    });
    expect(reasonOnline).toBeNull();
    expect(online.runner).toMatchObject({ state: 'online' });
    // Seen once, then gone: offline whenever it was paired, once when it was seen is written — waited
    // for by nobody, so a read at the same instant may still say connecting.
    await vi.waitFor(async () =>
      expect((await runners.mine(developerUser)).runner).toMatchObject({
        online: false,
        state: 'offline',
      }),
    );
    // Bea's, paired a moment ago and never seen: connecting, the same in her page and her wait.
    expect((await runners.mine(beaUser)).runner).toMatchObject({ state: 'connecting' });
    await expect(runners.waitOf(bea)).resolves.toEqual({
      state: 'connecting',
      reason: "pairing-bea's machine (bea-laptop) is connecting",
    });
    // Its minute of connecting passed, still never seen: offline.
    await db.prisma.runner.updateMany({
      where: { userId: beaUser.userId },
      data: { pairedAt: new Date(Date.now() - RUNNER_CONNECTING_MS - 1_000) },
    });
    expect((await runners.mine(beaUser)).runner).toMatchObject({ state: 'offline' });
    await expect(runners.waitOf(bea)).resolves.toEqual({
      state: 'offline',
      reason: "pairing-bea's machine (bea-laptop) is offline: open Tillerly Desktop on it",
    });
    await db.prisma.runner.deleteMany({ where: { userId: beaUser.userId } });
    await expect(runners.waitOf(bea)).resolves.toEqual({
      state: 'not_paired',
      reason: "pairing-bea's machine is not set up yet: see Settings › This machine",
    });
  });
});

describe("A Runner's versions and capabilities, at its hello (D117, D137)", () => {
  test('Given a Runner paired, when it says hello, then its versions are written and Settings › This machine shows its own; before its first hello it shows none', async () => {
    const runner = await runners.authenticate(await paired(developerUser));
    expect((await runners.mine(developerUser)).runner).toMatchObject({
      version: null,
      outdated: false,
    });

    await runners.greet(runner, {
      version: '0.2.0',
      protocolVersion: RUNNER_PROTOCOL_VERSION,
      capabilities: [],
    });

    expect((await runners.mine(developerUser)).runner).toMatchObject({
      version: '0.2.0',
      outdated: false,
    });
  });

  test('Given a Runner whose wire is older than the API accepts, when it says hello, then it is refused RUNNER_TOO_OLD, its versions written all the same, and Settings › This machine says it is outdated', async () => {
    const runner = await runners.authenticate(await paired(developerUser));

    await expect(
      runners.greet(runner, {
        version: '0.2.0',
        protocolVersion: 1,
        capabilities: [],
      }),
    ).rejects.toMatchObject({ code: 'RUNNER_TOO_OLD' });

    expect((await runners.mine(developerUser)).runner).toMatchObject({
      version: '0.2.0',
      outdated: true,
    });
  });

  test.each([
    ['older than the versioned wire (D117), with neither version', undefined, 0],
    ['of D136, which sends a minor', 1, 1],
  ])(
    "Given a Runner %s, when it says hello, then it is read with no capability and refused RUNNER_TOO_OLD: it would fail every resolver's job (D137)",
    async (_case, sent, spoken) => {
      const runner = await runners.authenticate(await paired(developerUser));
      const hello = runnerHelloBodySchema.parse({
        harnesses: [],
        runs: [],
        protocolVersion: sent,
        protocolMinor: 1,
      });

      expect(hello).toEqual({
        harnesses: [],
        runs: [],
        protocolVersion: spoken,
        version: null,
        capabilities: [],
      });
      await expect(runners.greet(runner, hello)).rejects.toMatchObject({ code: 'RUNNER_TOO_OLD' });
    },
  );

  test('Given a Runner naming its capabilities, when it says hello, then they are written on its row, a name this API does not know among them', async () => {
    const runner = await runners.authenticate(await paired(developerUser));

    await runners.greet(runner, {
      version: '0.3.0',
      protocolVersion: RUNNER_PROTOCOL_VERSION,
      capabilities: ['a-later-mechanism'],
    });

    expect(
      (await db.prisma.runner.findUniqueOrThrow({ where: { id: runner.runnerId } })).capabilities,
    ).toEqual(['a-later-mechanism']);
  });
});

describe('The Runner asking with a code, before its member pairs it (D77)', () => {
  test('Given a Runner asking, when its member reads its code, typed in lower case and without its dash, then they are told the name it gives itself and when it asked, and nothing is written', async () => {
    const before = Date.now();
    const { code } = await runners.requestPairing({ name: MACHINE });
    const stored = await db.prisma.runnerPairing.findFirstOrThrow();

    const view = await runners.pairingOf({ code: code.replace('-', '').toLowerCase() });

    expect(view.name).toBe(MACHINE);
    expect(new Date(view.askedAt).getTime()).toBeGreaterThanOrEqual(before - 1_000);
    expect(await db.prisma.runnerPairing.findFirstOrThrow()).toEqual(stored);
    expect(await db.prisma.runner.count()).toBe(0);
    await expect(runners.pair(developerUser, { code, replace: false })).resolves.toMatchObject({
      runner: { name: MACHINE },
    });
  });

  test('Given a code that cannot be one, no Runner printed, has expired or was paired already, when it is read, then it is refused as Pair with this code refuses it', async () => {
    const expired = await runners.requestPairing({ name: 'expired' });
    await db.prisma.runnerPairing.updateMany({ data: { expiresAt: new Date(Date.now() - 1) } });
    const approved = await runners.requestPairing({ name: 'approved' });
    await runners.pair(developerUser, { code: approved.code, replace: false });

    for (const code of ['hello', '0000-0000', expired.code, approved.code]) {
      await expect(runners.pairingOf({ code })).rejects.toMatchObject({
        code: 'PAIRING_CODE_REFUSED',
      });
    }
  });

  test('Given a person, when they read their Runner, then they are told the control plane a Runner is started with', async () => {
    await expect(runners.mine(developerUser)).resolves.toEqual({
      runner: null,
      paused: false,
      controlPlaneUrl: 'http://127.0.0.1:4100',
    });
  });
});

describe('A second machine of the person asks (D175)', () => {
  test('Given a Runner of the person paired, when another machine is approved without replace, then it is refused RUNNER_ON_ANOTHER_MACHINE naming the machine, when it was last seen and its running sessions, and nothing is revoked nor made', async () => {
    const first = await paired(developerUser, 'first-machine');
    const seenAt = new Date('2026-11-30T09:00:00.000Z');
    await db.prisma.runner.updateMany({ data: { lastSeenAt: seenAt } });
    revoked.length = 0;
    const { code } = await runners.requestPairing({ name: 'second-machine' });

    const refusal = await runners
      .pair(developerUser, { code, replace: false })
      .then(() => null)
      .catch((error: unknown) => error);

    expect(refusal).toBeInstanceOf(RunnerOnAnotherMachine);
    expect(refusal instanceof RunnerOnAnotherMachine && refusal.answer()).toEqual({
      code: 'RUNNER_ON_ANOTHER_MACHINE',
      message: expect.stringContaining('first-machine') as string,
      machine: 'first-machine',
      lastSeenAt: seenAt.toISOString(),
      runningSessions: 0,
    });
    await expect(runners.authenticate(first)).resolves.toMatchObject(developerUser);
    expect(await db.prisma.runner.count()).toBe(1);
    expect(revoked).toEqual([]);
    await expect(runners.pairingOf({ code })).resolves.toMatchObject({ name: 'second-machine' });
  });

  test('Given a Runner of the person paired, when another machine is approved with replace, then the first is revoked in the same transaction and the revocation announced', async () => {
    const first = await paired(developerUser, 'first-machine');
    revoked.length = 0;
    const { code, secret } = await runners.requestPairing({ name: 'second-machine' });

    await runners.pair(developerUser, { code, replace: true });

    await expect(runners.authenticate(first)).rejects.toMatchObject({ code: 'RUNNER_REVOKED' });
    await expect(
      runners.authenticate(tokenOf(await runners.claimPairing({ secret }))),
    ).resolves.toMatchObject(developerUser);
    expect(revoked).toEqual([developerUser.userId]);
    expect((await runners.mine(developerUser)).runner).toMatchObject({ name: 'second-machine' });
  });

  test('Given two machines of one person approved at once, neither replacing, when both commit, then one Runner is made and the other refused RUNNER_ON_ANOTHER_MACHINE (runners_one_paired_per_user)', async () => {
    const first = await runners.requestPairing({ name: 'first-machine' });
    const second = await runners.requestPairing({ name: 'second-machine' });

    const outcomes = await Promise.allSettled([
      runners.pair(developerUser, { code: first.code, replace: false }),
      runners.pair(developerUser, { code: second.code, replace: false }),
    ]);

    expect(outcomes.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(outcomes.find(({ status }) => status === 'rejected')).toMatchObject({
      reason: { code: 'RUNNER_ON_ANOTHER_MACHINE' },
    });
    expect(await db.prisma.runner.count({ where: { revokedAt: null } })).toBe(1);
  });

  test("Given the person's Runner, when it is read from each tenant of theirs, then it is the same Runner: the same page, the same wait, the same member on Settings › Teams", async () => {
    const runner = await runners.authenticate(await paired(developerUser, 'one-machine'));
    link.arrive(runner);

    const mine = await runners.mine(developerUser);
    const waits = [await runners.waitOf(developer), await runners.waitOf(alone)];
    const organization = await runners.ofMembers(developer);
    const own = await runners.ofMembers(alone);
    link.leave(runner);

    expect(mine.runner).toMatchObject({ name: 'one-machine', online: true });
    expect(waits).toEqual([null, null]);
    expect(organization.get(developer.memberId)).toMatchObject({ name: 'one-machine' });
    expect(own.get(alone.memberId)).toMatchObject({ name: 'one-machine' });
    // Once when it was last seen is written, as above.
    await vi.waitFor(async () =>
      expect(await runners.waitOf(alone)).toMatchObject({ state: 'offline' }),
    );
  });
});
