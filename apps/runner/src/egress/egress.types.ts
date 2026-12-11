import type { Duplex } from 'node:stream';
import type { EgressSession } from './egress.interface';

// What the proxy does with a connection whose first bytes are no HTTP request node:http reads: a
// SOCKS greeting it refuses, or anything else, answered 400.
export type ClientRejection = 'socks' | 'malformed';

// What the proxy does with such a connection, for the session it came to.
export type ClientRejectionHandler = (session: EgressSession, socket: Duplex) => void;

// How the proxy answers a request it does not send on — a refusal, a host it cannot reach — on the
// connection it came by: the raw socket of a CONNECT, the response of a plain request.
export type ProxyReply = (status: number, text: string) => void;

// The address family of a range, as a BlockList names it.
export type AddressFamily = 'ipv4' | 'ipv6';
