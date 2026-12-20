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

// What the first bytes a client sends in a tunnel are, read before any of them reaches the host: not
// enough yet, not a TLS handshake, a ClientHello and the server name it asks for (null: none), or a
// handshake that cannot be read — cut over records, past CLIENT_HELLO_MAX_BYTES, malformed.
export type ClientHelloReading =
  | { kind: 'more' }
  | { kind: 'other' }
  | { kind: 'hello'; serverName: string | null }
  | { kind: 'broken' };
