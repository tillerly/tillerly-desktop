import type { DomainErrorKind } from '../common/common.types';
import type { ControlRefusal, ControlRoute } from './control.interface';

// What the control socket serves (D157): the state now, and the state at each change, as
// server-sent events named CONTROL_EVENT; and since D160 its two writes, the Runner app's answer
// to a job waiting for its machine's confirmation and a confirmation removed.
export const CONTROL_PATHS = {
  status: '/status',
  watch: '/watch',
  confirmations: '/confirmations',
} as const;
export const CONTROL_ROUTES: readonly ControlRoute[] = [
  { key: 'status', method: 'GET', path: /^\/status$/ },
  { key: 'watch', method: 'GET', path: /^\/watch$/ },
  { key: 'answer', method: 'POST', path: /^\/confirmations$/ },
  { key: 'forget', method: 'DELETE', path: /^\/confirmations\/([A-Za-z0-9-]{1,64})$/ },
];
export const CONTROL_EVENT = 'status';

// The socket is its user's only, in a folder its user's only: no token guards it, its mode does — and
// no browser reaches a Unix socket, as it reaches a port of 127.0.0.1. A session's sandbox reaches no
// Unix socket either (allowAllUnixSockets false, D160): an agent never answers for its machine.
export const CONTROL_SOCKET_MODE = 0o600;
export const CONTROL_DIR_MODE = 0o700;

// The largest body a write takes: an answer is a few dozen bytes.
export const CONTROL_BODY_MAX_BYTES = 4_096;

const SERVED = 'GET /status, GET /watch, POST /confirmations or DELETE /confirmations/:id';

// What it refuses: a path it does not serve, a method its path does not take, a body it cannot read.
export const CONTROL_NOT_FOUND: ControlRefusal = { status: 404, message: `Not served: ${SERVED}` };
export const CONTROL_NOT_ALLOWED: ControlRefusal = {
  status: 405,
  message: `Not allowed: ${SERVED}`,
};
export const CONTROL_BAD_BODY: ControlRefusal = {
  status: 400,
  message: 'Not an answer: { id, confirmed } in JSON',
};

// A refusal of the confirmations, by its kind.
export const CONTROL_STATUS_OF: Readonly<Record<DomainErrorKind, number>> = {
  not_found: 404,
  conflict: 409,
  rejected: 400,
  forbidden: 403,
  unauthenticated: 401,
  too_many: 429,
};
