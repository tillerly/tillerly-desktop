import { z } from 'zod';
import { RUN_TOKEN_HEADER } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { TEST_DEV_PASSWORD, TEST_PLATFORM_TOKEN } from '../common/test-config';
import { parseAnswer } from '../compatibility/answers';
import { metAnswerOf } from '../../../../scripts/answers.mjs';
import type { DoorBodyOf, EmptyBody } from './door-bodies';
import type { DoorName } from './doors';
import type { IsolationApp } from './isolation-app';
import { TENANT_KIND, TENANT_ROUTE_PARAM } from '../../src/tenants/tenants.constants';

// Any JSON a door answers, read by zod's schema of JSON: an answer that is not JSON is its text.
const jsonSchema = z.json();
// The people of the isolation audit and how they call a door (D121): `Caller`, each call by its
// door, in the tenant it acts in; the four people — the member, a teammate, a stranger of
// organization B, a person alone —, each with their own tenant (D174), arranged through the doors
// themselves; and what a door answered.
//
// The JSON a door answers.
export type JsonValue = z.infer<typeof jsonSchema>;

// What a door answered: its status and its body.
export interface Answer {
  status: number;
  body: JsonValue;
  setCookie: string | null;
}

// The headers a call adds beside its caller's credential: what a client of /mcp accepts, the token
// of the run whose session calls (D94), and the address the server's proxy adds (D110).
export type CallHeaders = Partial<
  Record<'accept' | typeof RUN_TOKEN_HEADER | 'x-forwarded-for', string>
>;

// The address of a person's browser, as the server's proxy forwards it.
const PROXIED_ADDRESS = '203.0.113.7';

// Every header a caller sends: its credential, a write's Origin, a body's type, and the call's own.
type SentHeaders = CallHeaders &
  Partial<Record<'cookie' | 'authorization' | 'origin' | 'content-type', string>>;

// The headers as fetch takes them: the ones given a value.
const headersOf = (sent: SentHeaders): [string, string][] =>
  Object.entries(sent).flatMap(([name, value]): [string, string][] =>
    value === undefined ? [] : [[name, value]],
  );

const WRITES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
// The writes the dashboard always sends a JSON body with, an empty one included (http.post).
const WITH_BODY = new Set(['POST', 'PUT', 'PATCH']);
const NO_BODY: EmptyBody = {};

// The HTTP method of a door: a route's own, POST for a workflow MCP tool (called on /mcp).
export const methodOf = (door: DoorName): string =>
  door.startsWith('tool ') ? 'POST' : (door.split(' ')[0] ?? '');

// A caller of the service over HTTP, as the dashboard calls it: signed in by its cookie, a write
// sent with the dashboard's Origin and a JSON body — or with a bearer token: a member's Runner, or, on
// the server itself, the platform (D114). Each call names its door, whose method it uses and whose
// body it sends (door-bodies.ts); headers of the call's own are added to its credential's. A person
// acts in a tenant: the path of a route of the work names it `:tenantId`, as its door does, and the
// caller writes there the tenant it acts in (D174).
export class Caller {
  constructor(
    private readonly app: IsolationApp,
    private readonly credential: { cookie: string } | { bearer: string },
    // The headers it sends with every call.
    private readonly always: CallHeaders = {},
    // The tenant it acts in, which its calls of a route of the work name in their URL; none for a
    // caller who calls no route of the work (a Runner, the platform, nobody signed in yet).
    private readonly tenantId: string | null = null,
  ) {}

  // The same caller through the server's proxy, as the dashboard online reaches the API (D110): the
  // proxy adds X-Forwarded-For, so the call is not the server's own (local-access.ts).
  throughProxy(): Caller {
    return new Caller(
      this.app,
      this.credential,
      { 'x-forwarded-for': PROXIED_ADDRESS },
      this.tenantId,
    );
  }

  // The same caller, acting in the tenant given.
  inTenant(tenantId: string): Caller {
    return new Caller(this.app, this.credential, this.always, tenantId);
  }

  // A path as it is sent: the tenant it names, the one the caller acts in. A caller in no tenant
  // calling a route of the work is the test's mistake, never the service's answer.
  private urlPathOf(door: DoorName, path: string): string {
    const tenantParam = `:${TENANT_ROUTE_PARAM}`;
    if (path.includes(tenantParam) && this.tenantId === null) {
      throw new Error(`${door} called by a caller acting in no tenant`);
    }
    return path.replace(tenantParam, this.tenantId ?? tenantParam);
  }

  async call<Door extends DoorName>(
    door: Door,
    path: string,
    given?: DoorBodyOf<Door>,
    more: CallHeaders = {},
  ): Promise<Answer> {
    const method = methodOf(door);
    const body = given ?? (WITH_BODY.has(method) ? NO_BODY : undefined);
    const signedIn = 'cookie' in this.credential;
    // A header of the call's own, else the caller's.
    const header = (name: keyof CallHeaders): string | undefined => more[name] ?? this.always[name];
    const sent: SentHeaders = {
      accept: header('accept'),
      [RUN_TOKEN_HEADER]: header(RUN_TOKEN_HEADER),
      'x-forwarded-for': header('x-forwarded-for'),
      cookie: 'cookie' in this.credential ? this.credential.cookie : undefined,
      authorization: 'bearer' in this.credential ? `Bearer ${this.credential.bearer}` : undefined,
      origin:
        signedIn && WRITES.has(method) ? new URL(this.app.config.dashboardUrl).origin : undefined,
      'content-type': body === undefined ? undefined : 'application/json',
    };
    const response = await fetch(`${this.app.base}${this.urlPathOf(door, path)}`, {
      method,
      headers: headersOf(sent),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    const met = metAnswerOf(response.status, response.headers.get('content-type') ?? '', text);
    const answer: Answer = {
      status: response.status,
      body: met.json ? jsonSchema.parse(met.body) : text,
      setCookie: response.headers.get('set-cookie'),
    };
    // What the dashboard reads of the door, read as it reads it, today and by each published version
    // (D177): every call of the audit parses its answer.
    await parseAnswer(door, met);
    return answer;
  }

  // A call that must succeed, else the test stops with what it was answered.
  async ok<Door extends DoorName>(
    door: Door,
    path: string,
    body?: DoorBodyOf<Door>,
  ): Promise<Answer> {
    const answer = await this.call(door, path, body);
    if (answer.status >= 300) {
      throw new Error(`${door} ${path} answered ${answer.status}: ${JSON.stringify(answer.body)}`);
    }
    return answer;
  }

  // A call that must succeed, its answer read by the schema of what the test reads of it.
  async read<Door extends DoorName, Schema extends z.ZodType>(
    schema: Schema,
    door: Door,
    path: string,
    body?: DoorBodyOf<Door>,
  ): Promise<z.infer<Schema>> {
    return schema.parse((await this.ok(door, path, body)).body);
  }
}

// A person's own tenant (D174): made with them, theirs alone, their member there of no role.
export interface OwnTenant {
  tenantId: string;
  memberId: string;
}

// A person of the audit, signed in: whom they are, in which tenant and team they act, their own
// tenant, and their caller. A person acting in their own tenant is in no team: `teamId` is empty.
export interface Person {
  email: string;
  userId: string;
  memberId: string;
  tenantId: string;
  teamId: string;
  own: OwnTenant;
  caller: Caller;
}

// The people every door is tried with: the member (`developer`), an organization admin of
// organization A and admin of its team; a teammate, a member of the same team; a stranger, the admin of
// organization B, made by the platform as a real organization is, and admin of a team of B; and a
// person alone, registered by their email (D174), in their own tenant and in no organization.
export interface Tenants {
  developer: Person;
  teammate: Person;
  stranger: Person;
  alone: Person;
}

// What the audit reads of /api/me, of an invitation's link, of a row made.
const meSchema = z.object({
  user: z.object({ id: z.string() }),
  tenants: z.array(z.object({ id: z.string(), kind: z.string() })),
  member: z
    .object({
      id: z.string(),
      organization: z.object({ id: z.string() }),
      teams: z.array(z.object({ id: z.string() })),
    })
    .nullable(),
});
export const invitedSchema = z.object({ url: z.string() });
export const madeSchema = z.object({ id: z.string() });

const PASSWORD = 'a password of the audit';

// The email of the person alone, registered by the audit.
const ALONE_EMAIL = 'alone@initech.example';

// A person in no team: in their own tenant, where D51's team rule is an organization's.
const NO_TEAM = '';

const cookieOf = (answer: Answer): string => (answer.setCookie ?? '').split(';')[0] ?? '';

// A person's own tenant: its id as GET /api/me names it, their member there as the database holds
// it — no answer names it.
const ownTenantOf = async (
  app: IsolationApp,
  userId: string,
  tenants: z.infer<typeof meSchema>['tenants'],
): Promise<OwnTenant> => {
  const tenantId = tenants.find(({ kind }) => kind === TENANT_KIND.personal)?.id ?? '';
  const member = await app.db.prisma.member.findFirstOrThrow({
    where: { userId, tenantId },
    select: { id: true },
  });
  return { tenantId, memberId: member.id };
};

// A person of an organization, acting in it.
const personOf = async (app: IsolationApp, email: string, cookie: string): Promise<Person> => {
  const signedIn = new Caller(app, { cookie });
  const me = await signedIn.read(meSchema, 'GET /api/me', '/api/me');
  const member = me.member ?? Promise.reject(new Error(`${email} is no member`));
  const { id, organization, teams } = await member;
  return {
    email,
    userId: me.user.id,
    memberId: id,
    tenantId: organization.id,
    teamId: teams[0]?.id ?? NO_TEAM,
    own: await ownTenantOf(app, me.user.id, me.tenants),
    caller: signedIn.inTenant(organization.id),
  };
};

// The same person acting in their own tenant (D174): its member theirs, no team, every route of the
// work called there.
export const inTheirOwnTenant = (person: Person): Person => ({
  email: person.email,
  userId: person.userId,
  memberId: person.own.memberId,
  tenantId: person.own.tenantId,
  teamId: NO_TEAM,
  own: person.own,
  caller: person.caller.inTenant(person.own.tenantId),
});

// Registers by an email and the code sent to it, as a person with no invitation does:
// signed in by the answer, in their own tenant alone.
const registered = async (app: IsolationApp, email: string, name: string): Promise<Person> => {
  const anonymous = new Caller(app, { cookie: '' });
  await anonymous.ok('POST /api/registrations', '/api/registrations', {
    email,
    name,
    password: PASSWORD,
  });
  const verified = await anonymous.ok(
    'POST /api/registrations/verify',
    '/api/registrations/verify',
    {
      email,
      code: await app.mails.codeFor(email),
      password: PASSWORD,
    },
  );
  const caller = new Caller(app, { cookie: cookieOf(verified) });
  const me = await caller.read(meSchema, 'GET /api/me', '/api/me');
  const own = await ownTenantOf(app, me.user.id, me.tenants);
  return inTheirOwnTenant({
    email,
    userId: me.user.id,
    memberId: own.memberId,
    tenantId: own.tenantId,
    teamId: NO_TEAM,
    own,
    caller,
  });
};

// Joins from an invitation's link, as a person with no account does (D115): what the service answered.
export const joinOf = (app: IsolationApp, url: string, name: string): Promise<Answer> =>
  new Caller(app, { cookie: '' }).call('POST /api/invitations/join', '/api/invitations/join', {
    token: new URL(url).hash.slice(1),
    name,
    password: PASSWORD,
  });

// Joins, and must: signed in by the answer.
const joinFrom = async (app: IsolationApp, url: string, name: string): Promise<string> => {
  const answer = await joinOf(app, url, name);
  if (answer.status !== 200) {
    throw new Error(`Joining answered ${answer.status}: ${JSON.stringify(answer.body)}`);
  }
  return cookieOf(answer);
};

export const arrangeTenants = async (app: IsolationApp): Promise<Tenants> => {
  const anonymous = new Caller(app, { cookie: '' });
  const signedIn = await anonymous.call('POST /api/sign-in', '/api/sign-in', {
    email: app.config.devUserEmail,
    password: TEST_DEV_PASSWORD,
  });
  const developer = await personOf(app, app.config.devUserEmail, cookieOf(signedIn));

  const invited = await developer.caller.read(
    invitedSchema,
    'POST /api/tenants/:tenantId/invitations',
    '/api/tenants/:tenantId/invitations',
    {
      email: 'teammate@acme.example',
      organizationRole: 'member',
      teamId: developer.teamId,
      teamRole: 'member',
    },
  );
  const teammate = await personOf(
    app,
    'teammate@acme.example',
    await joinFrom(app, invited.url, 'Teammate'),
  );

  const platform = new Caller(app, { bearer: TEST_PLATFORM_TOKEN });
  const organization = await platform.read(
    madeSchema,
    'POST /api/platform/organizations',
    '/api/platform/organizations',
    { name: 'Globex' },
  );
  const adminInvited = await platform.read(
    invitedSchema,
    'POST /api/platform/organizations/:organizationId/invitations',
    `/api/platform/organizations/${organization.id}/invitations`,
    { email: 'stranger@globex.example', organizationRole: 'admin' },
  );
  const strangerCookie = await joinFrom(app, adminInvited.url, 'Stranger');
  const withoutTeam = await personOf(app, 'stranger@globex.example', strangerCookie);
  const team = await withoutTeam.caller.read(
    madeSchema,
    'POST /api/tenants/:tenantId/teams',
    '/api/tenants/:tenantId/teams',
    {
      name: 'Globex team',
    },
  );
  await withoutTeam.caller.ok(
    'PUT /api/tenants/:tenantId/teams/:id/members/:memberId',
    `/api/tenants/:tenantId/teams/${team.id}/members/${withoutTeam.memberId}`,
    { role: 'admin' },
  );
  const stranger = await personOf(app, 'stranger@globex.example', strangerCookie);
  const alone = await registered(app, ALONE_EMAIL, 'Alone');
  return { developer, teammate, stranger, alone };
};
