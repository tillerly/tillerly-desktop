import type { BlockList, Server, Socket } from 'node:net';
import type { Duplex } from 'node:stream';
import type { DestinationRefusal, SandboxMode } from '../protocol/sandbox/sandbox.types';
import type { AddressFamily, ClientHelloReading, ProxyReply } from './egress.types';
import type { PolicyDestination } from '../protocol/policies/policies.types';

// A range of addresses no session reaches: its first address, its prefix length and its family.
export interface AddressRange {
  address: string;
  prefix: number;
  family: AddressFamily;
}

// A refusal by address: the ranges it holds for, whether a member's destination rule lifts it
// (D153: the loopback's, never a link-local address's), and whether a registry passes it (a code
// host's addresses, which some registries share).
export interface AddressRule {
  refusal: DestinationRefusal;
  ranges: BlockList;
  lifted: boolean;
  registryPasses: boolean;
}

// What the proxy of a session is opened with (EgressService.open).
export interface EgressOpening {
  runId: string;
  mode: SandboxMode;
  // The hosts its commands never reach by name (RunJob.unreachableHosts: the code hosts', D87; the
  // control plane's, D94), as a sandbox names them: `host`, or `*.host` for every subdomain.
  unreachableHosts: readonly string[];
  // The destinations its member's Policy lets through (RunJob.memberPolicy, D153).
  allowedDestinations: readonly PolicyDestination[];
  // Told once for each refusal, as a line of the run's log.
  onRefused: (message: string) => void;
  // How a destination it would refuse is asked of its member (D154).
  asking: DestinationAsking;
}

// How the proxy asks a session's member for a destination it would refuse and a rule could lift — the
// loopback's, on a port of this machine no rule closes (D154): whether the session asks at all (a
// session of a control plane before D154 does not: refused as before), the session's ask, given
// by LocalRunner, and how long the proxy holds the connection waiting for its answer.
export interface DestinationAsking {
  asks: boolean;
  holdMs: number;
  // `destination` as host:port; `hold` aborts once the proxy held it holdMs.
  ask: (destination: string, hold: AbortSignal) => Promise<DestinationAnswer>;
}

// The member's answer to a destination: allowed, or refused with why.
export interface DestinationAnswer {
  allowed: boolean;
  message: string;
}

// The proxy opened for a session: its port on 127.0.0.1, or null for a session that has none.
export interface EgressHandle {
  port: number | null;
}

// Where a request to the proxy goes: a host as the proxy compares and resolves it, and a port.
export interface ProxyTarget {
  host: string;
  port: number;
}

// Where a plain HTTP request goes, and what it asks there: its path in origin form, and the authority
// of its URL (`host`, `host:8080`), the `Host` it is sent with.
export interface HttpTarget extends ProxyTarget {
  path: string;
  authority: string;
}

// A plain HTTP request sent on to the address resolved: its headers as node:http's raw list
// (`[name, value, name, value…]`).
export interface UpstreamRequest {
  address: string;
  port: number;
  method: string;
  path: string;
  headers: string[];
}

// What a destination's refusal is decided on: the host asked for, the hosts never reached.
export interface HostFacts {
  host: string;
  unreachableHosts: readonly string[];
}

// A destination as the proxy counts it while the session runs.
export interface DestinationTally {
  host: string;
  port: number;
  connections: number;
  firstAt: Date;
  lastAt: Date;
  refused: DestinationRefusal | null;
}

// The destinations of a session: those it holds by `host:port`, at most DESTINATIONS_HELD_MAX, and
// the keys of those it only counts beyond them.
export interface DestinationBook {
  held: Map<string, DestinationTally>;
  others: Set<string>;
}

// A connection to a destination, as it is recorded.
export interface DestinationVisit {
  host: string;
  port: number;
  at: Date;
  refused: DestinationRefusal | null;
}

// A session's proxy while it runs: its server and connections, what it counted, what it refuses by
// name, and the refusals already told.
export interface EgressSession {
  mode: SandboxMode;
  server: Server | null;
  sockets: Set<Socket>;
  book: DestinationBook;
  unreachableHosts: readonly string[];
  allowedDestinations: readonly PolicyDestination[];
  // The ports of this machine no rule opens: the local API's.
  closedPorts: readonly number[];
  // The addresses its names never reached resolved to when its proxy opened, refused as theirs.
  unreachableAddresses: BlockList;
  onRefused: (message: string) => void;
  asking: DestinationAsking;
  told: Set<string>;
}

// An address a host resolved to, which the proxy checks and then connects to: never resolved twice.
export interface ResolvedAddress {
  address: string;
  family: number;
}

// Whether the session's member is asked for a destination it is refused (D154): the port asked for,
// the ports no rule opens, and whether the session asks at all.
export interface AskedDestination {
  port: number;
  closedPorts: readonly number[];
  asks: boolean;
}

// What a refusal by address is decided on (D133, D153): the host and the port asked for, the
// destinations the session's Policy lets through, the ports no rule opens, and the addresses of the
// session's names never reached.
export interface DestinationAllowance {
  host: string;
  port: number;
  allowed: readonly PolicyDestination[];
  closedPorts: readonly number[];
  unreachable: BlockList;
}

// Whether a confined session reaches a host by its name (D202): the host and the port asked for, and
// the destinations the session's Policy lets through.
export interface ReachFacts {
  host: string;
  port: number;
  allowed: readonly PolicyDestination[];
}

// What the proxy checks of an address it resolved (D133, D202): the address, whether its member has
// just allowed the host — which lifts the loopback's refusal as a destination would —, and how the
// client is answered.
export interface AddressAdmission {
  resolved: ResolvedAddress;
  justAllowed: boolean;
  reply: ProxyReply;
}

// The first bytes a tunnel's client sent, held until they are read (ServerNameUtils): the bytes, and
// what they are.
export interface ClientFirstBytes {
  bytes: Buffer;
  reading: ClientHelloReading;
}

// A tunnel open on both sides, its client's bytes not yet carried: the client's connection and the
// host's.
export interface OpenTunnel {
  socket: Duplex;
  upstream: Socket;
}
