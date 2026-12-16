// The service has no login, holds the members' credentials and starts agents on this machine.
// Listening on 127.0.0.1 keeps the network out, not the browser: any page the person opens can
// send requests to 127.0.0.1, and with DNS rebinding (a host name of the attacker's resolving to
// 127.0.0.1) read the answers too. This policy is what tells the callers — the dashboard, in a browser
// or in Tillerly Desktop through its main process (D175), the people's Runners (/api/runner, and /mcp
// where they relay their agents' calls, with their token, D94) and a super admin (/api/platform: from
// this machine with the platform's token, D114, or from the dashboard signed in, D116) — apart from
// such a page. It runs before the Nest application handles a request, so its rules are
// plain functions rather than an injected util.

import type {
  LocalAccessPolicy,
  LocalAccessRefusal,
  LocalAccessRule,
  LocalAccessSetup,
  RequestFacts,
} from './common.interface';
import {
  API_PREFIX,
  MCP_PATH,
  RUNNER_PATH,
  RUNNER_ROUTES,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import {
  BEARER_HEADER,
  BROWSER_SAME_ORIGIN,
  REPARSED_TARGET,
  WITH_BODY,
  WRITES,
} from './common.constants';
import { PLATFORM_PATH } from './platform.constants';
import { LOOPBACK_NAMES } from '../config/local.constants';

// The local access policy (D93, D106, D114, D175, D184): the hosts and origins the API admits, and
// the rules that tell the dashboard, the Runners, the agents and a super admin apart from any page
// a browser opens.
//
// The hosts: the API's own port, which the agents and the Runners call, Vite's in development, since it
// proxies /api with the browser's Host, and the public URL's (D93), whose proxy keeps the browser's Host
// too. The origins: the dashboard's only — Vite's in development, the public URL's; none on a person's
// machine, where only Tillerly Desktop's main process calls, with no Origin — and
// never the API's own port: the API serves no page, so no page of its port ever writes to it (D106).
export const localAccessPolicy = ({
  apiPort,
  dashboardDevPorts,
  dashboardOrigins,
  signInCookie,
}: LocalAccessSetup): LocalAccessPolicy => {
  const hostsOf = (port: number) => LOOPBACK_NAMES.map((name) => `${name}:${port}`);
  const devHosts = dashboardDevPorts.flatMap(hostsOf);
  const dashboardHosts = dashboardOrigins.map((origin) => new URL(origin).host);
  return {
    hosts: new Set([hostsOf(apiPort), devHosts, dashboardHosts].flat()),
    origins: new Set(devHosts.map((host) => `http://${host}`).concat(dashboardOrigins)),
    localHosts: new Set(hostsOf(apiPort)),
    signInCookie,
  };
};

// Express routes without regard to case: /API/runs reaches the same controller as /api/runs.
const isUnder =
  (prefix: string) =>
  (path: string): boolean => {
    const lower = path.toLowerCase();
    return lower === prefix || lower.startsWith(`${prefix}/`);
  };
const isApi = isUnder(`/${API_PREFIX}`);
const isMcp = isUnder(`/${MCP_PATH}`);
const isRunner = isUnder(`/${API_PREFIX}/${RUNNER_PATH}`);
const isPlatform = isUnder(`/${API_PREFIX}/${PLATFORM_PATH}`);
// A Runner's routes before it has a token: it asks to be paired, then whether its member approved it.
const isPairing = isUnder(`/${API_PREFIX}/${RUNNER_PATH}/${RUNNER_ROUTES.pairings}`);
const mediaType = (contentType: string | undefined): string =>
  (contentType ?? '').split(';')[0]?.trim().toLowerCase() ?? '';

const hasBearer = (authorization: string | undefined): boolean =>
  BEARER_HEADER.test(authorization ?? '');

// The sign-in's cookie among a Cookie header's pairs, by its name.
const hasSignInCookie = (cookie: string | undefined, name: string): boolean =>
  (cookie ?? '').split(';').some((pair) => pair.trim().startsWith(`${name}=`));

// Tillerly Desktop's main process (D175): a header of the application's own, which no browser
// sends across origins — with no CORS its preflight fails —, so that a page of another site cannot
// say it.
const isDesktop = (request: RequestFacts): boolean => request.client !== undefined;

// On the server itself: at the API's own port on the loopback, never through the proxy, which keeps
// the public Host and always adds X-Forwarded-For.
const isFromServer = (request: RequestFacts, policy: LocalAccessPolicy): boolean =>
  policy.localHosts.has((request.host ?? '').toLowerCase()) && request.forwardedFor === undefined;

// The first rule that applies and does not hold refuses the request.
const RULES: readonly LocalAccessRule[] = [
  {
    // A request line may name its target as a whole URL (`POST http://host/api/… HTTP/1.1`), or as a
    // path Express re-reads (`GET /api\platform\organizations#x`, routed as /api/platform/organizations):
    // either way the rules below would read another path than the router matches. Only a plain path is
    // a target; browsers, the proxy and the Runners always send one.
    applies: () => true,
    holds: (request) => request.target.startsWith('/') && !REPARSED_TARGET.test(request.target),
    refusal: {
      status: 400,
      code: 'PATH_TARGET_REQUIRED',
      message: 'The request target must be a plain path.',
    },
  },
  {
    // DNS rebinding arrives with the attacker's host name.
    applies: () => true,
    holds: (request, policy) => policy.hosts.has((request.host ?? '').toLowerCase()),
    refusal: {
      status: 403,
      code: 'HOST_NOT_ALLOWED',
      message: 'The service answers on localhost only.',
    },
  },
  {
    // Any request another site makes the browser send, a GET from an <img> included: a GET can have
    // effects (the harness usage runs the CLI, the Builder's list calls Jira with the stored token).
    applies: (request) => isApi(request.path) || isMcp(request.path),
    holds: (request) =>
      request.fetchSite === undefined || BROWSER_SAME_ORIGIN.has(request.fetchSite),
    refusal: {
      status: 403,
      code: 'CROSS_SITE_REQUEST',
      message: 'Requests from other sites are refused.',
    },
  },
  {
    // One identity per request (D175): a browser's sign-in rides its cookie, Tillerly Desktop's a
    // bearer, a Runner and the platform a bearer of their own. A request carrying the sign-in's cookie
    // and a bearer is told neither, so that no guard has to choose which of the two it reads.
    applies: (request) => isApi(request.path) || isMcp(request.path),
    holds: (request, policy) =>
      !(hasBearer(request.authorization) && hasSignInCookie(request.cookie, policy.signInCookie)),
    refusal: {
      status: 400,
      code: 'ONE_IDENTITY_PER_REQUEST',
      message: "A request carries the sign-in's cookie or a bearer, never both.",
    },
  },
  {
    // The other caller: a member's Runner, which sends the token it was given when it paired. Nothing
    // else reaches /api/runner — the dashboard neither — but the pairing, which a member approves on
    // the dashboard; nor /mcp, where it relays its sessions' calls with their run tokens (D94).
    // Whose the token is, and whether it was revoked, RunnerTokenGuard reads from the database; the
    // token opens nothing else: outside these the other rules ask what they always asked.
    applies: (request) =>
      (isRunner(request.path) && !isPairing(request.path)) || isMcp(request.path),
    holds: (request) => hasBearer(request.authorization),
    refusal: {
      status: 401,
      code: 'RUNNER_TOKEN_REQUIRED',
      message: "Only a person's machine can call /api/runner and /mcp, with its token.",
    },
  },
  {
    // The platform's token answers on this machine only (D114): a bearer on /api/platform from
    // anywhere else — the proxy, Vite — is refused, whatever cookie comes with it, so a leaked token
    // alone opens nothing from outside. From outside, a super admin signs in on the dashboard (D116).
    applies: (request) => isPlatform(request.path) && hasBearer(request.authorization),
    holds: isFromServer,
    refusal: {
      status: 403,
      code: 'PLATFORM_LOCAL_ONLY',
      message:
        "The platform's token answers on the server only, at the API's own port on 127.0.0.1.",
    },
  },
  {
    // On the server, a super admin calls with the platform's token, from curl or Postman (D114):
    // whether it is the platform's, the platform's guard reads next. From the dashboard, no bearer:
    // the guard reads a super admin's sign-in instead (D116), and the rules below ask what they ask of
    // every dashboard's call.
    applies: (request) => isPlatform(request.path),
    holds: (request, policy) => hasBearer(request.authorization) || !isFromServer(request, policy),
    refusal: {
      status: 401,
      code: 'PLATFORM_TOKEN_REQUIRED',
      message:
        "On the server, only a super admin can call /api/platform, with the platform's token.",
    },
  },
  {
    // A browser sends Origin with every write; a write without the dashboard's is not the dashboard's.
    // Every path but /mcp, /api/runner and /api/platform with the platform's token (from the server
    // only, above), whose callers send no Origin and carry a token instead: a super admin's sign-in on
    // /api/platform is the dashboard's, and sends it. Nor a request of Tillerly Desktop's main process,
    // which sends no Origin and says `Tillerly-Client`, a header no page of another site can
    // send: the rule of fetch metadata above still refuses a cross-site request. No static file takes a
    // write, so a path the other rules do not recognise as the API is still not a door.
    applies: (request) =>
      !isMcp(request.path) &&
      !isRunner(request.path) &&
      !(isPlatform(request.path) && hasBearer(request.authorization)) &&
      !isDesktop(request) &&
      WRITES.has(request.method),
    holds: (request, policy) => policy.origins.has(request.origin ?? ''),
    refusal: {
      status: 403,
      code: 'ORIGIN_NOT_ALLOWED',
      message: 'Only the dashboard can change the service.',
    },
  },
  {
    // A form or text/plain body is what a page can send without a preflight; a JSON one is not.
    applies: (request) =>
      (isApi(request.path) || isMcp(request.path)) && WITH_BODY.has(request.method),
    holds: (request) => mediaType(request.contentType) === 'application/json',
    refusal: {
      status: 415,
      code: 'JSON_REQUIRED',
      message: 'The body must be JSON (Content-Type: application/json).',
    },
  },
];

export const refusalOf = (
  policy: LocalAccessPolicy,
  request: RequestFacts,
): LocalAccessRefusal | null =>
  RULES.find((rule) => rule.applies(request) && !rule.holds(request, policy))?.refusal ?? null;
