import { CODE_HOST_DOWNLOADS } from '../code-hosts/code-hosts.constants';
import {
  CLOUD_METADATA_RANGES,
  CODE_HOST_RANGES,
} from '../protocol/sandbox/never-reached.constants';
import { RUN_DESTINATIONS_MAX } from '../protocol/sandbox/sandbox.constants';
import type { DestinationRefusal } from '../protocol/sandbox/sandbox.types';
import type { AddressRange } from './egress.interface';

// The longest head of a request the proxy reads (node:http's `maxHeaderSize`), how long it waits for
// it (`headersTimeout`), and how often node:http checks that wait: a client that sends more, or
// nothing, is answered 400 and closed. A body has no limit of time: what follows the head is the
// host's to wait for.
export const HEAD_MAX_BYTES = 16 * 1024;
export const HEAD_TIMEOUT_MS = 30_000;
export const HEAD_CHECK_INTERVAL_MS = 1_000;

// The authority of a CONNECT (`host:port`, `[v6]:port`), and a host name as the proxy takes one,
// lower case.
export const AUTHORITY = /^(?:\[([0-9a-f:.]+)\]|([^:[\]]+)):(\d{1,5})$/i;
export const HOST_NAME = /^[a-z0-9_](?:[a-z0-9_.-]{0,251}[a-z0-9_])?$/;

// The first byte of a SOCKS greeting (versions 4 and 5): the proxy speaks HTTP only.
export const SOCKS_VERSIONS: readonly number[] = [0x04, 0x05];

// The destinations a session's proxy holds while it runs, refused or not, before it only counts
// them: the report keeps RUN_DESTINATIONS_MAX of them, the refused first. And how many it counts
// beyond, by key, before the count stops growing.
export const DESTINATIONS_HELD_MAX = RUN_DESTINATIONS_MAX * 4;
export const OTHER_DESTINATIONS_COUNTED_MAX = 100_000;

// The addresses no session reaches, checked on the address the proxy resolved and connects to (D133):
// the loopback — and the unspecified address, which reaches this machine too — and the
// link-local ones, where a cloud serves its metadata.
export const LOOPBACK_RANGES: readonly AddressRange[] = [
  { address: '127.0.0.0', prefix: 8, family: 'ipv4' },
  { address: '0.0.0.0', prefix: 8, family: 'ipv4' },
  { address: '::1', prefix: 128, family: 'ipv6' },
  { address: '::', prefix: 128, family: 'ipv6' },
];
export const LINK_LOCAL_RANGES: readonly AddressRange[] = [
  { address: '169.254.0.0', prefix: 16, family: 'ipv4' },
  { address: 'fe80::', prefix: 10, family: 'ipv6' },
];

// The addresses of the hosts no session reaches, whatever name it asks them by (D133): the code hosts'
// published ranges and the clouds' metadata, the protocol's, as `address/prefix`. A registry on
// REGISTRY_PORT passes them — some share a code host's addresses (codeload.github.com, ghcr.io) —, the
// server name of its tunnel read as every tunnel's is.
export const NEVER_REACHED_RANGES: readonly string[] =
  CODE_HOST_RANGES.concat(CLOUD_METADATA_RANGES);

// How long the proxy of a session waits, when it opens, for the addresses of the names it never
// reaches — its job's hosts, the code hosts, its clones' remotes —, which it refuses beside the ranges:
// a self-hosted code host, Bitbucket, an address a code host moved to. A name not answered in time
// adds none.
export const UNREACHABLE_LOOKUP_MS = 5_000;

// The TLS a tunnel's first bytes are read by (RFC 8446, RFC 6066): a record's header and its type of
// a handshake, a ClientHello's type, the server name's extension and its kind of a host name, and the
// most a client sends before its ClientHello is read whole — one record, the largest TLS allows.
export const TLS = {
  recordHeader: 5,
  handshake: 0x16,
  clientHello: 0x01,
  serverNameExtension: 0x0000,
  hostName: 0x00,
} as const;
export const CLIENT_HELLO_MAX_BYTES = TLS.recordHeader + 16_384;

// The extensions of a ClientHello that hide the server name the host is asked for: Encrypted Client
// Hello's, and the draft before it (ESNI). Its outer name may be a registry's while the host serves a
// code host by the inner one: no client a session runs sends them.
export const HIDDEN_NAME_EXTENSIONS: readonly number[] = [0xfe0d, 0xffce];

// The registries every confined session reaches (D202), on REGISTRY_PORT: the public registries of the
// usual ecosystems and the containers', then a code host's anonymous downloads (CODE_HOST_DOWNLOADS,
// where the Runner names its code hosts; their hosts with a login stay unreachable, D87). Every other
// host is a destination of the member's Policy, or asked of them. A name as a destination rule writes
// it: the host itself, `*.host` for every name below it.
export const REGISTRY_HOSTS: readonly string[] = [
  // npm
  'registry.npmjs.org',
  'registry.yarnpkg.com',
  'nodejs.org',
  // PyPI
  'pypi.org',
  'files.pythonhosted.org',
  // Maven and Gradle
  'repo.maven.apache.org',
  'repo1.maven.org',
  'plugins.gradle.org',
  'services.gradle.org',
  // Go
  'proxy.golang.org',
  'sum.golang.org',
  // Rust
  'crates.io',
  'index.crates.io',
  'static.crates.io',
  // RubyGems
  'rubygems.org',
  'index.rubygems.org',
  // Containers
  'registry-1.docker.io',
  'auth.docker.io',
  'production.cloudflare.docker.com',
  'ghcr.io',
].concat(CODE_HOST_DOWNLOADS);
export const REGISTRY_PORT = 443;

// The rule a refusal names, to the agent (the answer's body) and in the run's log.
export const REFUSAL_RULES: Record<DestinationRefusal, string> = {
  unreachable_host: 'a session never reaches this host',
  loopback: 'the loopback is out of reach of a session',
  link_local:
    'a link-local address (where a cloud serves its metadata) is out of reach of a session',
  not_allowed:
    "this host is not a registry a session reaches, nor a destination of the member's Policy: add it on Policies",
};
export const REFUSED_PREFIX = 'Refused by the machine';

// What the run's log says of a tunnel closed on its first bytes: the server name of its TLS was not the
// host it was opened to — a code host's behind another's address —, or could not be read.
export const SERVER_NAME_REFUSED =
  'its TLS asked for another host than the one the tunnel was opened to, or could not be read: a tunnel reaches only its own host';

// The refusals a session's member may lift by answering a Permission request (D154): the
// loopback's, as a destination rule does (D153), and a host the network's closure refuses (D202) —
// never on a port no rule opens; a host never reached and a link-local address are asked of nobody.
export const ASKED_REFUSALS: Readonly<Record<DestinationRefusal, boolean>> = {
  unreachable_host: false,
  loopback: true,
  link_local: false,
  not_allowed: true,
};

// How long the proxy holds a CONNECT, or a plain request, to a destination it asked a session's member
// for: most clients give up a CONNECT within 30 to 120 s. Answered in time, it connects; else it
// is refused, and the request stays pending — its answer applies to the next attempt.
export const PERMISSION_CONNECT_HOLD_MS = 30_000;
export const SOCKS_REFUSED = `${REFUSED_PREFIX}: a SOCKS connection — the machine's proxy speaks HTTP only`;

// What the proxy answers, in HTTP's words: a tunnel open, a refusal, a request it cannot read, a host
// it cannot reach.
export const TUNNEL_OPEN = 'HTTP/1.1 200 Connection Established\r\n\r\n';
export const ANSWER_STATUS = {
  refused: 403,
  malformed: 400,
  unreachable: 502,
} as const;
export const MALFORMED_REQUEST =
  "The machine's proxy reads CONNECT host:port, or an absolute http:// URL";

// The headers that are the proxy's or one connection's, never sent on, either way, beside those a
// `Connection` header names: node:http keeps each side's connection itself. A request's `Host` is the
// proxy's too: it is written from the URL checked, never taken from the client. A request keeps its
// `Transfer-Encoding`, from which node:http frames the body it sends on (a GET would otherwise go
// unframed); an answer drops it, node:http framing the body it sends back as its client can read it.
export const HOP_HEADERS: readonly string[] = [
  'proxy-connection',
  'proxy-authorization',
  'connection',
  'keep-alive',
];
export const REQUEST_DROPPED_HEADERS: readonly string[] = HOP_HEADERS.concat('host');
export const RESPONSE_DROPPED_HEADERS: readonly string[] = HOP_HEADERS.concat('transfer-encoding');
export const CONNECTION_HEADER = 'connection';
export const HOST_HEADER = 'Host';

// The port of a plain HTTP URL that names none.
export const HTTP_DEFAULT_PORT = 80;
