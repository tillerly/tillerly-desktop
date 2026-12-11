import { ROUTES_OF_THE_PERSON } from '@tillerly/contracts/tenants/tenants.constants';
import type { LocalAccessRule } from './http.interface';
// The statuses the fake answers, by what they say.
export const STATUS = {
  ok: 200,
  created: 201,
  accepted: 202,
  noContent: 204,
  rejected: 400,
  unauthenticated: 401,
  forbidden: 403,
  notFound: 404,
  methodNotAllowed: 405,
  conflict: 409,
  unsupportedMediaType: 415,
  internal: 500,
} as const;

// What a JSON answer's status is when its route names none: Nest's — a POST 201, any other 200.
export const JSON_STATUS_BY_METHOD: ReadonlyMap<string, number> = new Map([
  ['POST', STATUS.created],
]);

// The refusals of the fake that are no domain's: a body or a query its schema refuses (as the API's
// pipe), a route it does not have, a write that is not JSON, an answer it got wrong.
export const REFUSAL_CODES = {
  rejected: 'REQUEST_REJECTED',
  noRoute: 'NOT_FOUND',
  jsonRequired: 'JSON_REQUIRED',
  internal: 'INTERNAL',
} as const;

export const JSON_TYPE = 'application/json';
export const EVENT_STREAM_TYPE = 'text/event-stream';

// The methods that carry a JSON body: the local access policy of the API refuses any other body on
// them (common/local-access.ts), and so does the fake.
export const WITH_BODY: ReadonlySet<string> = new Set(['POST', 'PUT', 'PATCH']);

// The names the loopback is reached by, on any port (the API's LOOPBACK_NAMES): a Host of another
// name is a page's of another site, rebound to 127.0.0.1.
const LOOPBACK_NAMES: ReadonlySet<string> = new Set(['127.0.0.1', 'localhost', '[::1]']);
// A browser's own request: the same origin, or a URL the person typed (`none`); none from a
// Runner, Tillerly Desktop's main process, curl.
const BROWSER_SAME_ORIGIN: ReadonlySet<string> = new Set(['same-origin', 'none']);
const PORT_SUFFIX = /:\d+$/;

// The fake's local access policy, as the API's (common/local-access.ts) where a real Runner may be
// paired to it: the first rule that does not hold refuses the request, before any route.
export const LOCAL_ACCESS_RULES: readonly LocalAccessRule[] = [
  {
    holds: (facts) => LOOPBACK_NAMES.has(facts.host.replace(PORT_SUFFIX, '')),
    status: STATUS.forbidden,
    code: 'HOST_NOT_ALLOWED',
    message: 'The fake control plane answers on localhost only.',
  },
  {
    holds: (facts) => facts.fetchSite === null || BROWSER_SAME_ORIGIN.has(facts.fetchSite),
    status: STATUS.forbidden,
    code: 'CROSS_SITE_REQUEST',
    message: 'Requests from other sites are refused.',
  },
  {
    holds: (facts) => !WITH_BODY.has(facts.method) || facts.contentType.trim() === JSON_TYPE,
    status: STATUS.unsupportedMediaType,
    code: REFUSAL_CODES.jsonRequired,
    message: 'The body must be JSON (Content-Type: application/json).',
  },
];

// A route's parameter as Nest declares it (`:id`), and what it matches of a path.
export const DOOR_PARAMETER = /:([A-Za-z]+)/g;
export const PATH_SEGMENT = '([^/]+)';

// The API's prefix of a route of the work in a tenant: `/api/tenants/<id>/<rest>` answers as
// `/api/<rest>`, in that tenant.
export const IN_A_TENANT = /^\/api\/tenants\/([^/]+)(\/.+)$/;

// The routes that have no twin in a tenant: the person's own — their Runner too, which is no tenant's
// (D175) —, the Runner's, the sign-in and what comes before one. The contract's list, the one the
// dashboard reads (ROUTES_OF_THE_PERSON), under /api.
export const NOT_IN_A_TENANT: readonly string[] = ROUTES_OF_THE_PERSON.map(
  (route) => `/api${route}`,
);

// The routes of before whose twin in a tenant is named apart, a door of its own in the table of
// answers — the member's workspace (`/api/tenants/:tenantId/workspace`) and the tenant's settings
// (`/api/tenants/:tenantId/settings`) —: no twin of their own path.
export const NAMED_APART_IN_A_TENANT: ReadonlySet<string> = new Set([
  '/api/settings',
  '/api/organization/settings',
]);
