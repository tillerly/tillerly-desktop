import {
  INVITATION_ROUTES,
  INVITATIONS_PATH,
} from '@tillerly/contracts/invitations/invitations.constants';
import {
  PASSWORD_LINK_ROUTES,
  PASSWORD_LINKS_PATH,
} from '@tillerly/contracts/password-links/password-links.constants';
import {
  PASSWORD_RESET_ROUTES,
  PASSWORD_RESETS_PATH,
} from '@tillerly/contracts/password-resets/password-resets.constants';
import {
  REGISTRATION_ROUTES,
  REGISTRATIONS_PATH,
} from '@tillerly/contracts/registrations/registrations.constants';
import { LOCAL_SIGN_IN_PATH } from '@tillerly/contracts/sign-ins/local/local-sign-ins.constants';
import { DESKTOP_HEADERS, SIGN_IN_PATH } from '@tillerly/contracts/sign-ins/sign-ins.constants';
import { API_PREFIX as API } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import type { ForwardedRoute } from './dashboard.interface';

// The dashboard in Tillerly Desktop's window (D180): served by a scheme of the application,
// registered secure and standard before Electron is ready (main.ts), so that the dashboard runs as a
// browser runs it — its router, its absolute assets, its one relative fetch of /api, the clipboard of
// a secure context — on an origin no web page and no other process of the machine can reach.
export const DASHBOARD_SCHEME = 'tillerly-app';
export const DASHBOARD_HOST = 'dashboard';
export const DASHBOARD_ORIGIN = `${DASHBOARD_SCHEME}://${DASHBOARD_HOST}`;

// What the scheme may do (protocol.registerSchemesAsPrivileged): a standard URL (paths, a history), a
// secure context, the page's fetch, and an answer read as a stream.
export const DASHBOARD_PRIVILEGES = {
  standard: true,
  secure: true,
  supportFetchAPI: true,
  stream: true,
} as const;

// The paths the main process forwards to the control plane: the API's, and nothing else.
export const API_PREFIX = '/api/';

// The local sign-in (D185): the main process's own call, with the local secret the page never
// reads. Asked by the page it is nobody's (404): a wrong secret is counted
// against the address — the main process's own, 127.0.0.1 —, so a page could spend the budget the main
// process signs in with.
export const LOCAL_SIGN_IN_ROUTE = `/${API}/${LOCAL_SIGN_IN_PATH}`;
export const PAGE_REFUSED_PATHS: readonly string[] = [LOCAL_SIGN_IN_ROUTE];
// The slashes a path ends with, which the API's router ignores, read from the first of them: a path
// of nothing but slashes is read once.
export const TRAILING_SLASHES = /(?<!\/)\/+$/;

// The page every other path is answered with: the dashboard's router reads the path.
export const DASHBOARD_INDEX = 'index.html';

// The bearer every request carries once signed in, beside the desktop sign-in's headers, which are
// the API's (DESKTOP_HEADERS, D175).
export const AUTHORIZATION_HEADER = 'authorization';

// The only headers of the page's request the main process forwards: the page never sends a cookie, a
// bearer, an Origin or a header of the desktop's own — those are the main process's to write.
export const FORWARDED_REQUEST_HEADERS: ReadonlySet<string> = new Set([
  'accept',
  'accept-language',
  'content-type',
]);

// The headers of the control plane's answer the page never sees: the sign-in's token, a cookie,
// and what net.fetch undid already — the body arrives decoded, its length another.
export const STRIPPED_ANSWER_HEADERS: ReadonlySet<string> = new Set([
  DESKTOP_HEADERS.signInToken,
  'set-cookie',
  'content-encoding',
  'content-length',
  'transfer-encoding',
]);

// The five routes that begin a sign-in: their answer carries the token in Tillerly-Sign-In-Token.
// The main process names its machine on them alone. Each the API's (D200).
export const SIGN_IN_ROUTES: readonly ForwardedRoute[] = [
  { method: 'POST', path: `/${API}/${SIGN_IN_PATH}` },
  { method: 'POST', path: `/${API}/${REGISTRATIONS_PATH}/${REGISTRATION_ROUTES.verify}` },
  { method: 'POST', path: `/${API}/${PASSWORD_RESETS_PATH}/${PASSWORD_RESET_ROUTES.use}` },
  { method: 'POST', path: `/${API}/${PASSWORD_LINKS_PATH}/${PASSWORD_LINK_ROUTES.use}` },
  { method: 'POST', path: `/${API}/${INVITATIONS_PATH}/${INVITATION_ROUTES.join}` },
];

// Signing out (D115): its success ends the sign-in, whose token the main process forgets.
export const SIGN_OUT_ROUTE: ForwardedRoute = { method: 'DELETE', path: `/${API}/${SIGN_IN_PATH}` };

// The answer that says the sign-in ended (E's interface): the token is forgotten, and the dashboard's
// own NOT_SIGNED_IN takes the page to its sign-in.
export const SIGNED_OUT_STATUS = 401;

// The methods whose request has no body.
export const BODILESS_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD']);

// The dashboard's files by their extension; any other is served as bytes.
export const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};
export const DEFAULT_CONTENT_TYPE = 'application/octet-stream';
export const NOT_FOUND_STATUS = 404;

// The dashboard's Content Security Policy, a header of each of its pages: its own files, its
// own origin's fetch — the /api the main process forwards — and nothing else. In development,
// Vite's pages add their React refresh's inline preamble and their HMR's WebSocket to Vite's own
// server (ContentPolicyUtils).
export const DASHBOARD_POLICY: Readonly<Record<string, string>> = {
  'default-src': "'self'",
  'script-src': "'self'",
  'style-src': "'self' 'unsafe-inline'",
  'img-src': "'self' data:",
  'font-src': "'self' data:",
  'connect-src': "'self'",
  'object-src': "'none'",
  'base-uri': "'none'",
  'form-action': "'none'",
  'frame-ancestors': "'none'",
};
export const DEVELOPMENT_SCRIPT_SRC = "'self' 'unsafe-inline'";
export const POLICY_HEADER = 'content-security-policy';

// The permissions the dashboard's page is granted: writing the clipboard (its Copy buttons). Electron
// grants every permission unless told otherwise.
export const DASHBOARD_PERMISSIONS: ReadonlySet<string> = new Set(['clipboard-sanitized-write']);

// The links the page may hand the system's browser: http and https.
export const EXTERNAL_LINK = /^https?:\/\//;
