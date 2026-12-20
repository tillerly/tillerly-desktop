import 'reflect-metadata';
import { RequestMethod, type Abstract, type Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ModulesContainer } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SchedulerRegistry } from '@nestjs/schedule';
import { Test } from '@nestjs/testing';
import { createServer, type AddressInfo } from 'node:net';
import { z } from 'zod';
import {
  API_PREFIX,
  MCP_PATH,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { AppModule } from '../../src/app.module';
import { setUpEdge } from '../../src/common/edge';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { APP_CONFIG } from '../../src/config/app-config';
import type { AppConfig } from '../../src/config/config.interface';
import { LOCAL_DASHBOARD_URL, RATE_LIMIT_DEFAULTS } from '../../src/config/config.constants';
import type {
  VendorJsonAnswer,
  VendorRequest,
  VendorTextRequest,
  VendorTextResponse,
} from '../../src/connectors/vendors/vendors.interface';
import { McpProbeClient } from '../../src/connectors/probes/mcp-probe.client';
import { PrismaClient } from '../../src/generated/prisma/client';
import { PrismaService } from '../../src/prisma/prisma.service';
import { DATABASE_SESSION_OPTIONS } from '../../src/prisma/prisma.constants';
import { PrismaPg } from '@prisma/adapter-pg';
import type { McpProbeInput, McpProbeResult } from '../../src/connectors/probes/probes.interface';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { Mailer } from '../../src/mailer/mailer.port';
import { FakeMailer } from '../common/fake-mailer';
import { migratedDatabase, type TestDatabase } from '../integration/database';

// The service as main.ts starts it — AppModule whole, its edge set up by setUpEdge, on a migrated
// PostgreSQL database of its own — for the tenant isolation audit (D121): every door is
// called over HTTP, through its guard, its controller, its service and its repository. Three things
// differ from main.ts, and only these: the configuration is the test's (its database, its key, no
// rate limit to reach); the loops' intervals are removed as soon as the service has started, so a tick
// never runs behind a test's back — a loop's door is tried by calling its tick (get); the
// vendors are fakes that record what they were asked and with which credential; and the
// service's client to PostgreSQL, built as PrismaService builds it, counts the statements it sends —
// the statement budget's measure (D122).

// The service as main.ts starts it, on a migrated PostgreSQL database of its own, for the tenant
// isolation audit (D121): the loops ticked only when a case asks, the vendors and MCP servers faked
// to record each call and its credential, and the statements sent to PostgreSQL counted (D122).
//
// One call a vendor's client made: where to, and with which headers — the credential among them —,
// as the client asked VendorHttpUtils.json.
export type VendorCall = Pick<VendorRequest<z.ZodType>, 'url' | 'headers' | 'body'> & {
  method: NonNullable<VendorRequest<z.ZodType>['method']>;
};

// What a fake vendor answers to the calls whose URL matches: its body, read by the schema the
// client's call reads it with.
interface VendorAnswer {
  matches: RegExp;
  readBy: <T extends z.ZodType>(schema: T) => z.infer<T>;
}

// What a fake vendor answers to a text call whose URL matches (VendorHttpUtils.text): the tail's body
// and the whole resource's size in bytes (D163).
interface VendorTextAnswer {
  matches: RegExp;
  body: string;
  totalBytes: number;
}

// Every vendor's API, as the Jira, Bitbucket and Buildkite clients reach it (VendorHttpUtils.json):
// the call recorded, and answered by the first answer whose pattern its URL matches — given as the
// client's schema takes it, and parsed by the call's own schema, as the vendor's would be. A call
// nobody answers fails as an unreachable vendor.
export class FakeVendors extends VendorHttpUtils {
  readonly calls: VendorCall[] = [];
  private readonly answers: VendorAnswer[] = [];
  private readonly textAnswers: VendorTextAnswer[] = [];

  constructor() {
    super(new ErrorUtils(), new OptionalUtils());
  }

  // The body is checked by the client's schema it is given for — a fake the client would refuse
  // fails here —, then read by the call's.
  answer<Schema extends z.ZodType>(matches: RegExp, schema: Schema, body: z.input<Schema>): void {
    schema.parse(body);
    this.answers.unshift({ matches, readBy: (read) => read.parse(body) });
  }

  // A text answer (a job's log): the tail's body, and the whole size of the log in bytes.
  answerText(matches: RegExp, body: string, totalBytes: number): void {
    this.textAnswers.unshift({ matches, body, totalBytes });
  }

  // Every JSON call passes here, `json` among them: the fake answers no header, so a list a vendor
  // pages by one ends at its first page.
  override jsonAnswer<T extends z.ZodType>(
    request: VendorRequest<T>,
  ): Promise<VendorJsonAnswer<z.infer<T>>> {
    const { url, method = 'GET', headers, body, schema, failures } = request;
    this.calls.push({ url, method, headers, body });
    const answer = this.answers.find(({ matches }) => matches.test(url));
    return answer === undefined
      ? Promise.reject(failures.unreachable('No fake answer in the test'))
      : Promise.resolve({ body: answer.readBy(schema), headers: new Headers() });
  }

  override text(request: VendorTextRequest): Promise<VendorTextResponse> {
    const { url, authHeaders, failures } = request;
    this.calls.push({ url, method: 'GET', headers: authHeaders, body: undefined });
    const answer = this.textAnswers.find(({ matches }) => matches.test(url));
    return answer === undefined
      ? Promise.reject(failures.unreachable('No fake text answer in the test'))
      : Promise.resolve({ tail: Buffer.from(answer.body, 'utf8'), totalBytes: answer.totalBytes });
  }
}

// Every MCP server a connector's test probes: the probe recorded, and answered with the tools given.
export class FakeMcpServers {
  readonly probes: McpProbeInput[] = [];
  toolNames: string[] = [];

  probe(input: McpProbeInput): Promise<McpProbeResult> {
    this.probes.push(input);
    return Promise.resolve({
      ok: true,
      rejected: false,
      toolNames: this.toolNames,
      message: '',
      status: null,
      cause: null,
    });
  }
}

export interface IsolationApp {
  db: TestDatabase;
  config: AppConfig;
  base: string;
  vendors: FakeVendors;
  mcpServers: FakeMcpServers;
  // The emails the service sent: kept, never sent.
  mails: FakeMailer;
  // The doors the started service has: every route as `METHOD /path`, and the loops' names.
  routes: string[];
  loops: string[];
  // What the service has sent PostgreSQL so far.
  statements: StatementCount;
  // A provider of the service started: a loop's job, whose tick a case calls; a repository or the
  // transactions by their abstract token.
  get: <T>(type: Type<T> | Abstract<T>) => T;
  close: () => Promise<void>;
}

// One statement as Prisma sent it: its text, with $1… for its values, and the values, in JSON.
export interface SentStatement {
  query: string;
  params: string;
}

// How many of the last statements are kept with their text: enough for one request of the dashboard.
const RECENT_STATEMENTS = 100;

// The statements the service sent PostgreSQL, as Prisma's query events tell them: one per statement,
// whichever repository sent it; the last ones kept with their text, so that a spec can ask PostgreSQL
// how it runs them (EXPLAIN).
export class StatementCount {
  sent = 0;
  readonly recent: SentStatement[] = [];

  record(statement: SentStatement): void {
    this.sent += 1;
    this.recent.push(statement);
    this.recent.splice(0, Math.max(0, this.recent.length - RECENT_STATEMENTS));
  }
}

// The service's client as PrismaService builds it (its URL, its pool's size and its session in UTC,
// D214), counting what it sends into the count.
const countingClientOf = (config: AppConfig, count: StatementCount): PrismaClient => {
  const client = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: config.databaseUrl,
      max: config.databasePoolSize,
      options: DATABASE_SESSION_OPTIONS,
    }),
    log: [{ emit: 'event', level: 'query' }],
  });
  client.$on('query', ({ query, params }) => count.record({ query, params }));
  return client;
};

// A port of this machine nobody listens on: the edge must know the API's own port before it starts
// (the platform's token answers there only, D114).
const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const probe = createServer();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address: AddressInfo | string | null = probe.address();
      probe.close(() =>
        typeof address === 'object' && address !== null
          ? resolve(address.port)
          : reject(new Error('No port to listen on')),
      );
    });
  });

// What Nest's metadata states of a route, read by the schemas of what it keeps: its paths, its
// method.
const pathsSchema = z.union([z.string(), z.array(z.string())]).optional();
const methodSchema = z.enum(RequestMethod);

const pathsOf = (target: object): string[] =>
  [pathsSchema.parse(Reflect.getMetadata(PATH_METADATA, target)) ?? ''].flat();

// The handlers of a controller: the functions of its prototype that carry a method.
const handlersOf = (metatype: object): object[] => {
  const prototype: unknown = Reflect.get(metatype, 'prototype');
  return typeof prototype === 'object' && prototype !== null
    ? Object.getOwnPropertyNames(prototype)
        .map((name): unknown => Reflect.get(prototype, name))
        .flatMap((handler) => (typeof handler === 'function' ? [handler] : []))
        .filter((handler) => Reflect.hasMetadata(METHOD_METADATA, handler))
    : [];
};

const joined = (...parts: string[]): string =>
  `/${parts
    .flatMap((part) => part.split('/'))
    .filter((part) => part !== '')
    .join('/')}`;

// Every route of every controller the service registered, as Nest's metadata states it: the
// controller's path and the handler's, under the /api prefix but for /mcp (setUpEdge).
const routesOf = (app: NestExpressApplication): string[] =>
  Array.from(app.get(ModulesContainer).values())
    .flatMap((module) => Array.from(module.controllers.values()))
    .flatMap(({ metatype }) => (metatype === null ? [] : [metatype]))
    .flatMap((metatype) => {
      const prefixes = pathsOf(metatype);
      return handlersOf(metatype).flatMap((handler) => {
        const method =
          RequestMethod[methodSchema.parse(Reflect.getMetadata(METHOD_METADATA, handler))];
        return prefixes.flatMap((prefix) =>
          pathsOf(handler).map((path) => {
            const route = joined(prefix, path);
            const full = route === `/${MCP_PATH}` ? route : joined(API_PREFIX, route);
            return `${method} ${full}`;
          }),
        );
      });
    })
    .sort();

// The API on a person's machine (D184, D185), as its configuration reads it with TILLERLY_SECRETS
// keychain: a local secret, Tillerly Desktop's own dashboard and no origin of one admitted.
export interface LocalInstance {
  localSecret: string;
}

export const startIsolationApp = async (local?: LocalInstance): Promise<IsolationApp> => {
  const db = await migratedDatabase();
  const port = await freePort();
  // A hosted API, as the tests always started it, when no local instance is asked.
  const config: AppConfig = {
    environment: db.config.environment,
    devUserEmail: db.config.devUserEmail,
    devPassword: db.config.devPassword,
    signInCookie: db.config.signInCookie,
    dataDir: db.config.dataDir,
    credentialsKey: db.config.credentialsKey,
    databaseUrl: db.config.databaseUrl,
    databasePoolSize: db.config.databasePoolSize,
    harnessApiUrl: db.config.harnessApiUrl,
    host: db.config.host,
    controlPlaneUrl: db.config.controlPlaneUrl,
    publicHosts: db.config.publicHosts,
    tokenKey: db.config.tokenKey,
    platformToken: db.config.platformToken,
    mailer: db.config.mailer,
    trustProxy: db.config.trustProxy,
    localSecret: local?.localSecret ?? null,
    dashboardUrl: local === undefined ? db.config.dashboardUrl : LOCAL_DASHBOARD_URL,
    dashboardOrigins: local === undefined ? db.config.dashboardOrigins : [],
    dashboardDevPorts: local === undefined ? db.config.dashboardDevPorts : [],
    port,
    // A spec calls hundreds of doors in a minute, and signs in as several people.
    rateLimits: {
      perMinute: 1_000_000,
      pairingPerMinute: RATE_LIMIT_DEFAULTS.pairingPerMinute,
      authFailures: 1_000_000,
      authWindowMinutes: RATE_LIMIT_DEFAULTS.authWindowMinutes,
    },
  };
  const vendors = new FakeVendors();
  const mcpServers = new FakeMcpServers();
  const mails = new FakeMailer();
  const statements = new StatementCount();
  const client = countingClientOf(config, statements);
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(client)
    .overrideProvider(APP_CONFIG)
    .useValue(config)
    .overrideProvider(VendorHttpUtils)
    .useValue(vendors)
    .overrideProvider(McpProbeClient)
    .useValue(mcpServers)
    .overrideProvider(Mailer)
    .useValue(mails)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    bodyParser: false,
    forceCloseConnections: true,
    logger: false,
  });
  setUpEdge(app, config);
  await app.listen(port, '127.0.0.1');
  const scheduler = app.get(SchedulerRegistry);
  const loops = scheduler.getIntervals().sort();
  loops.forEach((name) => scheduler.deleteInterval(name));
  return {
    db,
    config,
    base: `http://127.0.0.1:${port}`,
    vendors,
    mcpServers,
    mails,
    routes: routesOf(app),
    loops,
    statements,
    get: (type) => app.get(type),
    close: async () => {
      await app.close();
      await client.$disconnect();
      await db.close();
    },
  };
};
