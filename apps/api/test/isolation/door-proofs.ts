import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { z } from 'zod';
import type { DoorBodyOf } from './door-bodies';
import {
  DOORS,
  hasTenantTwin,
  tenantTwinOf,
  type Door,
  type DoorFamily,
  type DoorName,
  type DoorScope,
} from './doors';
import { NOT_AN_ORGANIZATION } from '../../src/members/members.constants';
import { TENANT_NOT_FOUND } from '../../src/tenants/tenants.constants';
import { startIsolationApp, type IsolationApp, type VendorCall } from './isolation-app';
import { changesBetween, settledSnapshotOf, snapshotOf } from './snapshot';
import type { PushedEvent } from './runners';
import {
  arrangeTenants,
  inTheirOwnTenant,
  type Answer,
  type CallHeaders,
  type Caller,
  type JsonValue,
  type Person,
  type Tenants,
} from './tenants';

// A door's proof: three parties arranged over HTTP, the door called by each, the rows compared. Under
// 5 s alone; beside the rest of the suite on a loaded machine (a load average of 15 to 50), past
// vitest's 5 s with nothing wrong. Given more, a red proof is the door's, not the machine's.
const DOOR_PROOF_TIMEOUT_MS = 30_000;

// The door proofs (D121), one shape for every door, driven by doors.ts: a family's spec
// gives each of its doors a case, and the shape does the rest. A case is typed by its door — the body
// it sends is the door's (door-bodies.ts) — and by the names of the ids it is called with.

// What a family's cases are tried in: the service started once for the file, with its three people.
export interface World {
  app: IsolationApp;
  tenants: Tenants;
}

// The parties every case arranges a value of: `developer`, a member of organization A; `teammate`,
// their teammate; `stranger`, of another organization. The person alone is the tenants' proofs',
// never a case's. Below, "the member" is `developer`.
export type Party = 'developer' | 'teammate' | 'stranger';

// A door of doors.ts, by its name.
type KnownDoor = Door<DoorName>;

// A value of each party's, made one after the other.
export const ofEachParty = async <T>(
  of: (party: Party) => Promise<T>,
): Promise<Record<Party, T>> => ({
  developer: await of('developer'),
  teammate: await of('teammate'),
  stranger: await of('stranger'),
});

const PARTIES: readonly Party[] = ['developer', 'teammate', 'stranger'];

// Who calls a door: a person, from the dashboard; or another caller of the service the case names —
// a member's Runner, an agent's session through it (15b).
export type CallerOf = Party | ((world: World) => Promise<Caller>);

// The path, body and headers of one call of a door: its body the door's, and a header beyond the
// caller's credential (a run's token on /mcp).
export interface DoorRequest<Name extends DoorName> {
  path: string;
  body?: DoorBodyOf<Name>;
  headers?: CallHeaders;
}

// What a door answers, read as the proofs compare it: the answer itself, unless the door wraps it —
// a workflow tool's, in its JSON-RPC envelope.
export type AnswerReader = (answer: Answer) => Answer;

// The ids a door is called with, by their names: `{ id }`, `{ planId, ticketId }`.
export type Ids<Name extends string> = Record<Name, string>;

// The ids each party has for the door: the caller's own, the stranger's (organization B), the
// teammate's — required on a member's door —, and any mix of them that must be refused too (the
// caller's plan with the stranger's ticket draft): a mix answers what the caller's own answers with
// the ids it borrows made missing — the plan found, the draft not.
export interface PartiesIds<Name extends string> {
  own: Ids<Name>;
  stranger: Ids<Name>;
  teammate?: Ids<Name>;
  crossed?: Ids<Name>[];
}

// A door taking ids: called with the stranger's, or a crossed mix, it answers what it answers
// for ids that do not exist — its status and its code, or its whole body when it has no code (an
// empty page); with a teammate's, it refuses; none of these changes a row anywhere; called with the
// caller's own, it succeeds.
export interface IdDoorCase<Name extends DoorName, IdName extends string> {
  door: Name;
  caller?: CallerOf;
  arrange: (world: World) => Promise<PartiesIds<IdName>>;
  request: (ids: Ids<IdName>, world: World) => DoorRequest<Name>;
  read?: AnswerReader;
  // Ids that do not exist, when the door's schema refuses the default's shape (a worktree's 16 hex).
  missing?: Ids<IdName>;
  // What the caller's own call answers, when success is not a 2xx a test can reach (say why).
  ownStatus?: number;
  // False for a case of an organization's teams (DoorCase.acrossTenants).
  acrossTenants?: false;
}

// The values a caller's own door must answer, and those it must not.
export interface OwnValues {
  own: string[];
  others: string[];
}

// The same, with the ids its request names (a filter of a list) or its check after reads.
export interface OwnValuesWithIds<IdName extends string> extends OwnValues {
  ids: Ids<IdName>;
}

// A door taking no id of a row: it answers the caller's rows — none of the other's, and the
// caller's own it was given — and writes no row naming the other. What it changes outside the
// database (the API's memory, a vendor called) the case checks after the call.
export interface OwnDoorCase<Name extends DoorName> {
  door: Name;
  caller?: CallerOf;
  arrange?: (world: World) => Promise<OwnValues>;
  request: (world: World) => DoorRequest<Name>;
  read?: AnswerReader;
  ownStatus?: number;
  after?: (world: World) => Promise<void>;
  // False for a case that needs a teammate in the caller's tenant (DoorCase.acrossTenants).
  acrossTenants?: false;
}

// The same, its request and its check after given the ids its arrangement named.
export interface OwnDoorWithIdsCase<Name extends DoorName, IdName extends string> {
  door: Name;
  caller?: CallerOf;
  arrange: (world: World) => Promise<OwnValuesWithIds<IdName>>;
  request: (world: World, ids: Ids<IdName>) => DoorRequest<Name>;
  read?: AnswerReader;
  ownStatus?: number;
  after?: (world: World, ids: Ids<IdName>) => Promise<void>;
  // False for a case that needs a teammate in the caller's tenant (DoorCase.acrossTenants).
  acrossTenants?: false;
}

// What a stream pushes a listener once the parties acted: its own values, none of the others'.
export interface StreamValues {
  events: readonly PushedEvent[];
  own: string[];
  others: string[];
}

// A stream (a member's Runner's, 15b): the other parties and the listener act — each of their doors
// pushing on its member's stream —, and the listener's stream carries what its own acts pushed, and
// nothing the others' did.
export interface StreamDoorCase<Name extends DoorName> {
  door: Name;
  arrange: (world: World) => Promise<StreamValues>;
  act: (world: World) => Promise<void>;
}

// What one party's work is named by, for a loop's tick: in the rows the tick writes and the
// vendors' calls it makes — a ticket's id, a key, a pull request's path, a commit —; and the
// credential their calls carry, as a vendor reads it, for a loop that asks one.
export interface LoopWork {
  marks: string[];
  credential?: string;
}

export type PartiesWork = Record<Party, LoopWork>;

// A loop: each party has work for its tick — the member's and the teammate's in
// organization A, the stranger's in B —; one tick does each party's with its own credential and
// writes it on its own rows only: no row it writes, no call it makes, names two parties' work, or one
// party's with the other organization. What each party's work became the case checks after.
export interface LoopDoorCase<Name extends DoorName> {
  door: Name;
  arrange: (world: World) => Promise<PartiesWork>;
  tick: (app: IsolationApp) => Promise<void>;
  after: (world: World, work: PartiesWork) => Promise<void>;
}

// The ids a platform's door is called with: an organization's and its row's, or none; and any mix of
// two organizations' — an invitation of B's named under A —, which answers as the row's id that does
// not exist.
export interface PlatformIds<Name extends string> {
  own: Ids<Name>;
  crossed?: Ids<Name>[];
}

// A door of the platform (D114, D116): every person of an organization — a member, an admin of
// one, of either organization —, from the server itself and through its proxy as the dashboard online,
// is refused and changes nothing, and so is any other caller the case names (a super admin's sign-in
// on a route of the platform's token only); the caller it admits succeeds; and a mix of two
// organizations' ids answers as an id that does not exist.
export interface PlatformDoorCase<Name extends DoorName, IdName extends string> {
  door: Name;
  admitted: CallerOf;
  refused?: CallerOf[];
  arrange: (world: World) => Promise<PlatformIds<IdName>>;
  request: (ids: Ids<IdName>, world: World) => DoorRequest<Name>;
}

// One use of a secret of organization A's: by whom, and the request that carries it.
export interface SecretUse<Name extends DoorName> {
  caller: Caller;
  request: DoorRequest<Name>;
}

// A door with a secret of its own: its secret is its id, so no other's is refused here — its
// spec refuses a wrong one (doors.ts) —; used with one of organization A's, it succeeds, and neither
// answers nor writes anything of B's. What it must not have ended of the others' the case checks
// after.
export interface SecretDoorCase<Name extends DoorName> {
  door: Name;
  arrange: (world: World) => Promise<SecretUse<Name>>;
  ownStatus?: number;
  after?: (world: World) => Promise<void>;
}

// A case as a family's spec hands it over: its door, its kind, and its proof, which keeps the case's
// types.
export interface DoorCase {
  kind: 'ids' | 'own' | 'stream' | 'loop' | 'platform' | 'secret';
  door: DoorName;
  // False for a case of an organization's teams, or that needs a teammate in the caller's tenant —
  // which a person's own tenant has not —: it is not tried across the member's own tenant and their
  // organization.
  acrossTenants?: false;
  prove: (world: World, door: KnownDoor) => Promise<void>;
}

const MISSING = 'missing-isolation-id';

const missingOf = <IdName extends string>(ids: Ids<IdName>): Ids<IdName> => {
  const missing = structuredClone(ids);
  for (const name in missing) {
    missing[name] = `${MISSING}-${name}`;
  }
  return missing;
};

// The caller's own ids with those a mix borrows from another made missing.
const borrowedMissing = <IdName extends string>(
  own: Ids<IdName>,
  crossed: Ids<IdName>,
  missing: Ids<IdName>,
): Ids<IdName> => {
  const borrowed = structuredClone(own);
  for (const name in borrowed) {
    borrowed[name] = crossed[name] === own[name] ? own[name] : missing[name];
  }
  return borrowed;
};

const callerOf = (world: World, caller: CallerOf = 'developer'): Promise<Caller> =>
  typeof caller === 'function' ? caller(world) : Promise.resolve(world.tenants[caller].caller);

const asItIs: AnswerReader = (answer) => answer;

// A refusal's code, as the API's filter answers it.
const refusalSchema = z.object({ code: z.string() });

const codeOf = (answer: Answer): JsonValue => {
  const refusal = refusalSchema.safeParse(answer.body);
  return refusal.success ? refusal.data.code : answer.body;
};

const refusalOf = (answer: Answer) => ({ status: answer.status, code: codeOf(answer) });

const succeeded = (answer: Answer, ownStatus: number | undefined): boolean =>
  ownStatus === undefined
    ? answer.status >= 200 && answer.status < 300
    : answer.status === ownStatus;

// The scopes whose other is the teammate too: a member's own, and a person's (D175).
const OF_THE_CALLER: ReadonlySet<DoorScope> = new Set(['member', 'person']);

// The people's ids a door must not answer to the caller, nor write on: the stranger's — their
// tenant, member, user and team — always; the teammate's — their member and user, their team being
// the caller's — on a member's door. Neither a team of none, nor the member's user: where the other
// is the member in their other tenant, they are one user in both.
const othersOf = (door: KnownDoor, { developer, stranger, teammate }: Tenants): string[] =>
  [stranger.tenantId, stranger.memberId, stranger.userId, stranger.teamId]
    .concat(OF_THE_CALLER.has(door.scope) ? [teammate.memberId, teammate.userId] : [])
    .filter((id) => id !== '' && id !== developer.userId);

const mentions = (value: JsonValue | readonly PushedEvent[], needle: string): boolean =>
  JSON.stringify(value).includes(needle);

const proveIdDoor = async <Name extends DoorName, IdName extends string>(
  world: World,
  door: KnownDoor,
  doorCase: IdDoorCase<Name, IdName>,
): Promise<void> => {
  const { app } = world;
  const read = doorCase.read ?? asItIs;
  const ids = await doorCase.arrange(world);
  expect(
    OF_THE_CALLER.has(door.scope) && ids.teammate === undefined,
    `${door.door} is a member's door: its case gives the teammate's ids`,
  ).toBe(false);
  const caller = await callerOf(world, doorCase.caller);
  const callWith = async (with_: Ids<IdName>): Promise<Answer> => {
    const { path, body, headers } = doorCase.request(with_, world);
    return read(await caller.call(doorCase.door, path, body, headers));
  };
  const unchangedBy = async (with_: Ids<IdName>): Promise<Answer> => {
    const before = await settledSnapshotOf(app.db.prisma);
    const answer = await callWith(with_);
    expect(
      changesBetween(before, await snapshotOf(app.db.prisma)),
      `${door.door} with ${JSON.stringify(with_)} changed rows`,
    ).toEqual([]);
    return answer;
  };

  const missingIds = doorCase.missing ?? missingOf(ids.own);
  const missing = await unchangedBy(missingIds);

  const stranger = await unchangedBy(ids.stranger);
  expect(refusalOf(stranger), `${door.door} with the stranger's ids`).toEqual(refusalOf(missing));
  for (const crossed of ids.crossed ?? []) {
    const answer = await unchangedBy(crossed);
    const asMissing = await unchangedBy(borrowedMissing(ids.own, crossed, missingIds));
    expect(refusalOf(answer), `${door.door} with ${JSON.stringify(crossed)}`).toEqual(
      refusalOf(asMissing),
    );
  }
  if (ids.teammate !== undefined) {
    const teammate = await unchangedBy(ids.teammate);
    expect(teammate.status, `${door.door} with the teammate's ids`).toBeGreaterThanOrEqual(400);
  }

  const own = await callWith(ids.own);
  expect(
    succeeded(own, doorCase.ownStatus),
    `${door.door} with the caller's own ids answered ${own.status}: ${JSON.stringify(own.body)}`,
  ).toBe(true);
};

const proveOwnDoor = async <Name extends DoorName, IdName extends string>(
  world: World,
  door: KnownDoor,
  doorCase: OwnDoorWithIdsCase<Name, IdName>,
): Promise<void> => {
  const { app, tenants } = world;
  const values = await doorCase.arrange(world);
  const caller = await callerOf(world, doorCase.caller);
  const others = values.others.concat(othersOf(door, tenants));
  const { path, body, headers } = doorCase.request(world, values.ids);
  const before = await settledSnapshotOf(app.db.prisma);
  const answer = (doorCase.read ?? asItIs)(await caller.call(doorCase.door, path, body, headers));
  // Settled again: what the call set going behind its answer (a session it queued, dispatched) is
  // the call's too.
  const changes = changesBetween(before, await settledSnapshotOf(app.db.prisma));

  expect(
    succeeded(answer, doorCase.ownStatus),
    `${door.door} answered ${answer.status}: ${JSON.stringify(answer.body)}`,
  ).toBe(true);
  expect(others.filter((other) => mentions(answer.body, other))).toEqual([]);
  expect(values.own.filter((own) => !mentions(answer.body, own))).toEqual([]);
  expect(changes.filter(({ row }) => others.some((other) => row.includes(other)))).toEqual([]);
  await doorCase.after?.(world, values.ids);
};

const NO_VALUES: OwnValues = { own: [], others: [] };
const NO_IDS: Ids<never> = {};

const STREAM_TRIES = 40;
const STREAM_TRY_EVERY_MS = 50;

const proveStreamDoor = async <Name extends DoorName>(
  world: World,
  doorCase: StreamDoorCase<Name>,
): Promise<void> => {
  const { events, own, others } = await doorCase.arrange(world);
  const since = events.length;
  await doorCase.act(world);
  const pushed = () => events.slice(since);
  // What a door pushes behind its answer arrives a moment later: the listener's own, then a moment
  // more for anything of the others' that would come with it.
  for (
    let tries = 0;
    own.some((value) => !mentions(pushed(), value)) && tries < STREAM_TRIES;
    tries += 1
  ) {
    await new Promise((resolve) => setTimeout(resolve, STREAM_TRY_EVERY_MS));
  }
  await new Promise((resolve) => setTimeout(resolve, STREAM_TRY_EVERY_MS * 4));

  expect(own.filter((value) => !mentions(pushed(), value))).toEqual([]);
  expect(others.filter((value) => mentions(pushed(), value))).toEqual([]);
};

// The ids of organization B's — its organization, its member, user and team —: what a door used in
// organization A neither answers nor writes.
const strangersOf = ({ stranger }: Tenants): string[] => [
  stranger.tenantId,
  stranger.memberId,
  stranger.userId,
  stranger.teamId,
];

// What names a party's work in a row a tick wrote: its marks and its member.
const namesOf = (world: World, work: PartiesWork, party: Party): string[] =>
  work[party].marks.concat(world.tenants[party].memberId);

const proveLoopDoor = async <Name extends DoorName>(
  world: World,
  doorCase: LoopDoorCase<Name>,
): Promise<void> => {
  const { app, tenants } = world;
  const work = await doorCase.arrange(world);
  const since = app.vendors.calls.length;
  const before = await settledSnapshotOf(app.db.prisma);
  await doorCase.tick(app);
  const changes = changesBetween(before, await settledSnapshotOf(app.db.prisma));
  const calls = app.vendors.calls.slice(since);

  const named = (text: string, names: (party: Party) => string[]): Party[] =>
    PARTIES.filter((party) => names(party).some((name) => text.includes(name)));
  const otherOrganization = (party: Party): string =>
    tenants[party === 'stranger' ? 'developer' : 'stranger'].tenantId;
  const mixed = changes.filter(({ row }) => {
    const parties = named(row, (party) => namesOf(world, work, party));
    return parties.length > 1 || parties.some((party) => row.includes(otherOrganization(party)));
  });
  expect(mixed, `${doorCase.door} wrote a row of two parties`).toEqual([]);

  const carriersOf = (call: VendorCall): Party[] =>
    named(JSON.stringify(call.headers), (party) => [work[party].credential ?? []].flat());
  const asked = calls.filter((call) => {
    const carriers = carriersOf(call);
    const parties = named(
      `${call.url} ${JSON.stringify(call.body ?? null)}`,
      (party) => work[party].marks,
    );
    return carriers.length > 1 || parties.some((party) => !carriers.includes(party));
  });
  expect(asked, `${doorCase.door} asked for a party's work with another's credential`).toEqual([]);
  const withOwn = PARTIES.filter((party) => work[party].credential !== undefined).filter(
    (party) => !calls.some((call) => carriersOf(call).includes(party)),
  );
  expect(withOwn, `${doorCase.door} never asked with these parties' own credential`).toEqual([]);

  await doorCase.after(world, work);
};

// The statuses of a caller the platform refuses: not signed in, or signed in as no super admin.
const REFUSED_BY_THE_PLATFORM = [401, 403];

const provePlatformDoor = async <Name extends DoorName, IdName extends string>(
  world: World,
  door: KnownDoor,
  doorCase: PlatformDoorCase<Name, IdName>,
): Promise<void> => {
  const { app } = world;
  const ids = await doorCase.arrange(world);
  const callWith = async (caller: Caller, with_: Ids<IdName>): Promise<Answer> => {
    const { path, body, headers } = doorCase.request(with_, world);
    return caller.call(doorCase.door, path, body, headers);
  };
  const unchangedBy = async (caller: Caller, with_: Ids<IdName>): Promise<Answer> => {
    const before = await settledSnapshotOf(app.db.prisma);
    const answer = await callWith(caller, with_);
    expect(
      changesBetween(before, await snapshotOf(app.db.prisma)),
      `${door.door} with ${JSON.stringify(with_)} changed rows`,
    ).toEqual([]);
    return answer;
  };

  const people = PARTIES.flatMap((party) => {
    const { caller } = world.tenants[party];
    return [caller, caller.throughProxy()];
  });
  const others = await Promise.all(
    (doorCase.refused ?? []).map((refused) => callerOf(world, refused)),
  );
  for (const [index, refused] of people.concat(others).entries()) {
    const answer = await unchangedBy(refused, ids.own);
    expect(
      REFUSED_BY_THE_PLATFORM,
      `${door.door} answered ${answer.status}: ${JSON.stringify(answer.body)} to refused caller ${index}`,
    ).toContain(answer.status);
  }
  const admitted = await callerOf(world, doorCase.admitted);
  const missingIds = missingOf(ids.own);
  for (const crossed of ids.crossed ?? []) {
    const answer = await unchangedBy(admitted, crossed);
    const asMissing = await unchangedBy(admitted, borrowedMissing(ids.own, crossed, missingIds));
    expect(refusalOf(answer), `${door.door} with ${JSON.stringify(crossed)}`).toEqual(
      refusalOf(asMissing),
    );
  }
  const own = await callWith(admitted, ids.own);
  expect(
    succeeded(own, undefined),
    `${door.door} admitted answered ${own.status}: ${JSON.stringify(own.body)}`,
  ).toBe(true);
};

const proveSecretDoor = async <Name extends DoorName>(
  world: World,
  door: KnownDoor,
  doorCase: SecretDoorCase<Name>,
): Promise<void> => {
  const { app, tenants } = world;
  const { caller, request } = await doorCase.arrange(world);
  const before = await settledSnapshotOf(app.db.prisma);
  const answer = await caller.call(doorCase.door, request.path, request.body, request.headers);
  const changes = changesBetween(before, await settledSnapshotOf(app.db.prisma));
  const strangers = strangersOf(tenants);

  expect(
    succeeded(answer, doorCase.ownStatus),
    `${door.door} answered ${answer.status}: ${JSON.stringify(answer.body)}`,
  ).toBe(true);
  expect(strangers.filter((id) => mentions(answer.body, id))).toEqual([]);
  expect(changes.filter(({ row }) => strangers.some((id) => row.includes(id)))).toEqual([]);
  await doorCase.after?.(world);
};

export const idDoor = <Name extends DoorName, IdName extends string>(
  doorCase: IdDoorCase<Name, IdName>,
): DoorCase => ({
  kind: 'ids',
  door: doorCase.door,
  acrossTenants: doorCase.acrossTenants,
  prove: (world, door) => proveIdDoor(world, door, doorCase),
});

// The values of a door taking no id, with the ids it names: none.
const withNoIds = ({ own, others }: OwnValues): OwnValuesWithIds<never> => ({
  own,
  others,
  ids: NO_IDS,
});

// A door taking no id, as a door whose ids are none.
const withIdsOf = <Name extends DoorName>(
  doorCase: OwnDoorCase<Name>,
): OwnDoorWithIdsCase<Name, never> => ({
  door: doorCase.door,
  caller: doorCase.caller,
  arrange: async (arranged) => withNoIds((await doorCase.arrange?.(arranged)) ?? NO_VALUES),
  request: (requested) => doorCase.request(requested),
  read: doorCase.read,
  ownStatus: doorCase.ownStatus,
  after: async (checked) => doorCase.after?.(checked),
});

export const ownDoor = <Name extends DoorName>(doorCase: OwnDoorCase<Name>): DoorCase => ({
  kind: 'own',
  door: doorCase.door,
  acrossTenants: doorCase.acrossTenants,
  prove: (world, door) => proveOwnDoor(world, door, withIdsOf(doorCase)),
});

export const ownDoorWithIds = <Name extends DoorName, IdName extends string>(
  doorCase: OwnDoorWithIdsCase<Name, IdName>,
): DoorCase => ({
  kind: 'own',
  door: doorCase.door,
  acrossTenants: doorCase.acrossTenants,
  prove: (world, door) => proveOwnDoor(world, door, doorCase),
});

export const streamDoor = <Name extends DoorName>(doorCase: StreamDoorCase<Name>): DoorCase => ({
  kind: 'stream',
  door: doorCase.door,
  prove: (world) => proveStreamDoor(world, doorCase),
});

export const loopDoor = <Name extends DoorName>(doorCase: LoopDoorCase<Name>): DoorCase => ({
  kind: 'loop',
  door: doorCase.door,
  prove: (world) => proveLoopDoor(world, doorCase),
});

export const platformDoor = <Name extends DoorName, IdName extends string>(
  doorCase: PlatformDoorCase<Name, IdName>,
): DoorCase => ({
  kind: 'platform',
  door: doorCase.door,
  prove: (world, door) => provePlatformDoor(world, door, doorCase),
});

export const secretDoor = <Name extends DoorName>(doorCase: SecretDoorCase<Name>): DoorCase => ({
  kind: 'secret',
  door: doorCase.door,
  prove: (world, door) => proveSecretDoor(world, door, doorCase),
});

const titles: Record<DoorCase['kind'], (door: Door) => string> = {
  ids: (door) =>
    `Given the other's ids, when ${door.door} is called, then it answers as for ids that do not exist and changes nothing, and the caller's own succeeds`,
  own: (door) =>
    `Given the caller's own, when ${door.door} is called, then it answers and writes nothing of the other's`,
  stream: (door) =>
    `Given the others acting, when ${door.door} is listened to, then it pushes the listener's own and nothing of the others'`,
  loop: (door) =>
    `Given work in both organizations and of two members, when ${door.door} ticks once, then each party's is done with its own credential, on its own rows`,
  platform: (door) =>
    `Given the people of both organizations, when they call ${door.door}, then each is refused and nothing changes; the caller it admits succeeds, and a mix of two organizations' ids is not found`,
  secret: (door) =>
    `Given a secret of organization A's, when ${door.door} is used with it, then it succeeds and neither answers nor writes anything of organization B's`,
};

// A person of the audit calling the twins of the doors in the tenant they act in.
const inTheirTenant = (person: Person): Person => ({
  email: person.email,
  userId: person.userId,
  memberId: person.memberId,
  tenantId: person.tenantId,
  teamId: person.teamId,
  own: person.own,
  caller: person.caller.inTenant(person.tenantId),
});

// The world of the audit, each person calling the twins in the tenant they act in: the three of the
// organizations in theirs, the person alone in their own.
const inTheirTenants = (world: World): World => ({
  app: world.app,
  tenants: {
    developer: inTheirTenant(world.tenants.developer),
    teammate: inTheirTenant(world.tenants.teammate),
    stranger: inTheirTenant(world.tenants.stranger),
    alone: world.tenants.alone,
  },
});

// The worlds that cross a person's own tenant and their organization: the member acts in one, and
// "the other" is the member in the other — so a case's stranger's rows are the member's own, made in
// the tenant they do not act in. A personal tenant has its owner alone: on a tenant's door, what a
// case gives the teammate there is the member's own, which the tenant shares
// with nobody; on a member's door, the teammate stays in organization A, as another member whose rows
// are refused.
interface Crossing {
  name: string;
  scopes: ReadonlySet<DoorScope>;
  worldIn: (world: World) => World;
  title: (door: string) => string;
}

const ownAgainstOrganizationTitle = (door: string): string =>
  `Given the member in their own tenant and their rows of their organization, when ${door} is called with those, then it answers as for ids that do not exist, writes nothing of the organization's, and their own succeeds`;

const ownAgainstOrganization = (
  teammateOf: (developer: Person, teammate: Person) => Person,
): ((world: World) => World) => {
  return (world) => ({
    app: world.app,
    tenants: {
      developer: inTheirOwnTenant(world.tenants.developer),
      teammate: teammateOf(world.tenants.developer, world.tenants.teammate),
      stranger: inTheirTenant(world.tenants.developer),
      alone: world.tenants.alone,
    },
  });
};

const CROSSINGS: readonly Crossing[] = [
  {
    name: "the member's own tenant against their organization, a tenant's doors",
    scopes: new Set(['tenant']),
    worldIn: ownAgainstOrganization((developer) => inTheirOwnTenant(developer)),
    title: ownAgainstOrganizationTitle,
  },
  {
    name: "the member's own tenant against their organization, a member's doors",
    scopes: new Set(['member']),
    worldIn: ownAgainstOrganization((_developer, teammate) => inTheirTenant(teammate)),
    title: ownAgainstOrganizationTitle,
  },
  {
    name: "the member's organization against their own tenant",
    scopes: new Set(['tenant', 'member']),
    worldIn: (world) => ({
      app: world.app,
      tenants: {
        developer: inTheirTenant(world.tenants.developer),
        teammate: inTheirTenant(world.tenants.teammate),
        stranger: inTheirOwnTenant(world.tenants.developer),
        alone: world.tenants.alone,
      },
    }),
    title: (door) =>
      `Given the member in their organization and their rows of their own tenant, when ${door} is called with those, then it answers as for ids that do not exist, writes nothing of their own tenant's, and the organization's succeeds`,
  },
];

// The kinds of case that cross a person's two tenants: a door taking ids, or answering the caller's.
const CROSSED_KINDS: ReadonlySet<DoorCase['kind']> = new Set(['ids', 'own']);

// A door's path with every parameter given an id no row has.
const pathWithoutIds = (door: DoorName): string =>
  (door.split(' ')[1] ?? '').replace(/:[A-Za-z]+/g, 'no-such-id');

// What every call of a list answered, by its status and its code; and that none changed a row.
const answersOf = async (
  world: World,
  door: KnownDoor,
  callers: readonly Caller[],
): Promise<[number, JsonValue][]> => {
  const before = await settledSnapshotOf(world.app.db.prisma);
  const answers: [number, JsonValue][] = [];
  for (const caller of callers) {
    const answer = await caller.call(door.door, pathWithoutIds(door.door));
    answers.push([answer.status, codeOf(answer)]);
  }
  expect(changesBetween(before, await settledSnapshotOf(world.app.db.prisma))).toEqual([]);
  return answers;
};

// A twin called in a tenant not the caller's — the member's organization or own tenant, the person
// alone's, by the stranger of another organization; the member's two, by the person alone — or in no
// tenant at all: TENANT_NOT_FOUND, the same for each, and nothing changes.
const proveOthersTenantRefused = async (world: World, door: KnownDoor): Promise<void> => {
  const { developer, stranger, alone } = world.tenants;
  const strangerIn = [developer.tenantId, developer.own.tenantId, alone.tenantId, 'no-such-tenant'];
  const aloneIn = [developer.tenantId, developer.own.tenantId, 'no-such-tenant'];
  const callers = strangerIn
    .map((tenantId) => stranger.caller.inTenant(tenantId))
    .concat(aloneIn.map((tenantId) => alone.caller.inTenant(tenantId)));
  const answers = await answersOf(world, door, callers);
  expect(answers).toEqual(callers.map((): [number, JsonValue] => [404, TENANT_NOT_FOUND]));
};

// A door of an organization's people called in a person's own tenant — the person alone's, the
// member's own —: NOT_AN_ORGANIZATION, and nothing changes.
const proveNotAnOrganization = async (world: World, door: KnownDoor): Promise<void> => {
  const { developer, alone } = world.tenants;
  const callers = [alone.caller, developer.caller.inTenant(developer.own.tenantId)];
  const answers = await answersOf(world, door, callers);
  expect(answers).toEqual(callers.map((): [number, JsonValue] => [403, NOT_AN_ORGANIZATION]));
};

// A describe on a service of its own, its people arranged from the start and set in the world it is
// given: a person paired, a session queued, in one world never reach another's cases.
const describeOnItsOwn = (
  title: string,
  worldIn: (world: World) => World,
  tests: (worldOf: () => World) => void,
): void => {
  describe(title, () => {
    let world: World;

    beforeAll(async () => {
      const app = await startIsolationApp();
      world = worldIn({ app, tenants: await arrangeTenants(app) });
    }, 60_000);

    afterAll(async () => {
      await world.app.close();
    });

    tests(() => world);
  });
};

// Tries every door of a family, each with its cases — one, or one per way an
// id reaches it (a path, a query's filter): a door of the family with no case, or a case with no
// door, fails.
export const proveDoors = (family: DoorFamily, cases: readonly DoorCase[]): void => {
  const doors: KnownDoor[] = DOORS.filter((door) => door.family === family);
  let world: World;

  beforeAll(async () => {
    const app = await startIsolationApp();
    world = { app, tenants: await arrangeTenants(app) };
  }, 60_000);

  afterAll(async () => {
    await world.app.close();
  });

  describe(`The doors of ${family}, against another organization and a teammate (D121)`, () => {
    test(`Given doors.ts, when the cases of ${family} are read, then each door has one, and each case a door`, () => {
      expect(Array.from(new Set(cases.map(({ door }) => door))).sort()).toEqual(
        doors.map(({ door }) => door).sort(),
      );
    });

    for (const doorCase of cases) {
      const door = doors.find(({ door: name }) => name === doorCase.door);
      if (door !== undefined) {
        test(
          titles[doorCase.kind](door),
          async () => {
            await doorCase.prove(world, door);
          },
          DOOR_PROOF_TIMEOUT_MS,
        );
      }
    }
  });

  // The twins in a tenant: each case of a door again, every person calling its twin in
  // the tenant they act in; every twin refused in a tenant not the caller's, and an organization's in
  // a person's own; and each case of the work again across the member's own tenant and their
  // organization, both ways.
  const twins = doors.filter(({ door: name }) => hasTenantTwin(name));
  // A family whose doors have no twin (the Runner's, the agents', the loops, the platform) has none to try.
  if (twins.length > 0) {
    const twinCases = cases.flatMap((doorCase) =>
      twins
        .filter(({ door: name }) => name === doorCase.door)
        .map((door) => ({ doorCase, door, twin: tenantTwinOf(door.door) })),
    );
    describeOnItsOwn(`The doors of ${family} in the caller's tenant`, inTheirTenants, (worldOf) => {
      for (const { doorCase, door, twin } of twinCases) {
        test(
          titles[doorCase.kind]({ door: twin, family, scope: door.scope }),
          async () => {
            await doorCase.prove(worldOf(), door);
          },
          DOOR_PROOF_TIMEOUT_MS,
        );
      }
      for (const door of twins) {
        test(
          `Given a tenant not the caller's in the URL, when ${tenantTwinOf(door.door)} is called, then it is not found, TENANT_NOT_FOUND, as in no tenant at all, and nothing changes`,
          async () => {
            await proveOthersTenantRefused(worldOf(), door);
          },
          DOOR_PROOF_TIMEOUT_MS,
        );
      }
      for (const door of twins.filter(({ scope }) => scope === 'organization')) {
        test(
          `Given a person's own tenant in the URL, when ${tenantTwinOf(door.door)} is called, then it is refused, NOT_AN_ORGANIZATION, and nothing changes`,
          async () => {
            await proveNotAnOrganization(worldOf(), door);
          },
          DOOR_PROOF_TIMEOUT_MS,
        );
      }
    });

    const crossedCases = twinCases.filter(
      ({ doorCase }) => CROSSED_KINDS.has(doorCase.kind) && doorCase.acrossTenants !== false,
    );
    for (const crossing of CROSSINGS) {
      const ofCrossing = crossedCases.filter(({ door }) => crossing.scopes.has(door.scope));
      if (ofCrossing.length > 0) {
        describeOnItsOwn(
          `The doors of ${family}, ${crossing.name}`,
          crossing.worldIn,
          (worldOf) => {
            for (const { doorCase, door, twin } of ofCrossing) {
              test(
                crossing.title(twin),
                async () => {
                  await doorCase.prove(worldOf(), door);
                },
                DOOR_PROOF_TIMEOUT_MS,
              );
            }
          },
        );
      }
    }
  }
};
