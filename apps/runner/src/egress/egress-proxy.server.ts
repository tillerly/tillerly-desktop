import { Injectable } from '@nestjs/common';
import {
  createServer,
  STATUS_CODES,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { Server as NetServer, Socket } from 'node:net';
import { pipeline, type Duplex } from 'node:stream';
import { ErrorUtils } from '../common/utils/error.utils';
import { LOCAL_HOST } from '../config/config.constants';
import type { DestinationRefusal } from '../protocol/sandbox/sandbox.types';
import {
  ANSWER_STATUS,
  HEAD_CHECK_INTERVAL_MS,
  HEAD_MAX_BYTES,
  HEAD_TIMEOUT_MS,
  MALFORMED_REQUEST,
  REFUSAL_RULES,
  REFUSED_PREFIX,
  SERVER_NAME_REFUSED,
  SOCKS_REFUSED,
  TUNNEL_OPEN,
  UNREACHABLE_LOOKUP_MS,
} from './egress.constants';
import type {
  AddressAdmission,
  ClientFirstBytes,
  EgressSession,
  HttpTarget,
  OpenTunnel,
  ProxyTarget,
  ResolvedAddress,
} from './egress.interface';
import type { ClientRejection, ClientRejectionHandler, ProxyReply } from './egress.types';
import { Upstream } from './upstream.port';
import { DestinationsUtils } from './utils/destinations.utils';
import { EgressRulesUtils } from './utils/egress-rules.utils';
import { lookupFailureSchema } from './egress.validators';
import { ProxyTargetUtils } from './utils/proxy-target.utils';
import { ServerNameUtils } from './utils/server-name.utils';

// The proxy of one confined session (D133): an HTTP server of node:http on 127.0.0.1 at a port the
// system picks, which Claude Code's sandbox — or any harness's — lets its commands out to and nowhere
// else. node:http reads each request's head (never more than HEAD_MAX_BYTES, never longer than
// HEAD_TIMEOUT_MS); the proxy refuses a host by its name, refuses one that is neither a
// registry nor a destination of the Policy (D202), resolves it, refuses its address — a code host's
// among them, by its published ranges and by what the session's names never reached resolved to when
// the proxy opened —, then connects to that address: a tunnel of bytes for CONNECT, never decrypted,
// its client's first bytes held until the server name of its TLS is read and refused unless it is the
// tunnel's host; a plain HTTP request sent on in origin form, each request of a connection checked on
// its own. Each request is a
// destination counted; each refusal answered 403 with its rule and told once in the run's log. A
// refusal its member may lift (the loopback, or a host the network's closure refuses, on a port no rule
// closes) is asked of them first (D154):
// the request held up to its hold, connected once allowed, else refused 403 in words that say
// to try again — the Permission request staying pending, its answer applying to the next attempt. A
// SOCKS greeting is closed, told once.
@Injectable()
export class EgressProxyServer {
  // What becomes of a connection node:http could not read.
  private readonly rejections: Record<ClientRejection, ClientRejectionHandler> = {
    socks: (session, socket) => this.refuseSocks(session, socket),
    malformed: (_session, socket) =>
      this.answer(socket, ANSWER_STATUS.malformed, MALFORMED_REQUEST),
  };

  constructor(
    private readonly targets: ProxyTargetUtils,
    private readonly rules: EgressRulesUtils,
    private readonly destinations: DestinationsUtils,
    private readonly upstream: Upstream,
    private readonly errors: ErrorUtils,
    private readonly serverNames: ServerNameUtils,
  ) {}

  // The session's names never reached resolved first, their addresses refused as theirs.
  async listen(session: EgressSession): Promise<Server> {
    session.unreachableAddresses = this.rules.unreachableListOf(
      await this.addressesOf(session.unreachableHosts),
    );
    const server = createServer({
      maxHeaderSize: HEAD_MAX_BYTES,
      headersTimeout: HEAD_TIMEOUT_MS,
      requestTimeout: 0,
      connectionsCheckingInterval: HEAD_CHECK_INTERVAL_MS,
      // A request in absolute form names its host in its URL, which the proxy writes as `Host`.
      requireHostHeader: false,
    });
    server.on('connection', (socket: Socket) => this.track(session, socket));
    // A failure of the proxy's own ends the connection it came by, never the Runner.
    server.on('connect', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
      this.tunnel(session, request, socket, head).catch(() => socket.destroy());
    });
    server.on('request', (request: IncomingMessage, response: ServerResponse) => {
      this.relay(session, request, response).catch((error: unknown) =>
        this.respond(
          response,
          ANSWER_STATUS.unreachable,
          `The machine's proxy could not send the request on: ${this.errors.messageOf(error)}`,
        ),
      );
    });
    server.on('clientError', (error: Error, socket: Duplex) =>
      this.rejections[this.targets.rejectionOf(error)](session, socket),
    );
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, LOCAL_HOST, () => {
        server.off('error', reject);
        resolve();
      });
    });
    return server;
  }

  // Every connection of the session ended, and its listener closed; nothing for a session with none.
  async close(session: EgressSession): Promise<void> {
    session.sockets.forEach((socket) => socket.destroy());
    const server = session.server;
    if (!server) {
      return;
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  portOf(server: NetServer | null): number | null {
    const address = server?.address();
    return typeof address === 'object' && address ? address.port : null;
  }

  // CONNECT host:port: once the address answers, `200`, the host's bytes carried back at once — a host
  // may speak first —, and the client's once its first ones are read (ServerNameUtils), those sent
  // after the head first; else `502`. The tunnel ends when either side does.
  private async tunnel(
    session: EgressSession,
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ): Promise<void> {
    const reply: ProxyReply = (status, text) => this.answer(socket, status, text);
    const target = this.targets.tunnelOf(request.url ?? '');
    if (!target) {
      return reply(ANSWER_STATUS.malformed, MALFORMED_REQUEST);
    }
    const resolved = await this.admit(session, target, reply);
    if (!resolved) {
      return;
    }
    const upstream = this.upstream.connect(resolved.address, target.port);
    const unreachable = (error: Error): void =>
      reply(
        ANSWER_STATUS.unreachable,
        `${target.host}:${target.port} could not be reached: ${error.message}`,
      );
    upstream.on('error', unreachable);
    socket.once('close', () => upstream.destroy());
    upstream.once('connect', () => {
      upstream.off('error', unreachable);
      socket.write(TUNNEL_OPEN);
      pipeline(upstream, socket, () => upstream.destroy());
      this.firstBytesOf(socket, head)
        .then((first) => this.carry(session, target, { socket, upstream }, first))
        .catch(() => socket.destroy());
    });
  }

  // The first bytes the client sends in its tunnel, held until they say what they are; null when the
  // client ends or closes first.
  private firstBytesOf(socket: Duplex, head: Buffer): Promise<ClientFirstBytes | null> {
    return new Promise((resolve) => {
      let bytes = head;
      const settle = (first: ClientFirstBytes | null): void => {
        socket.off('data', take);
        socket.off('end', gone);
        socket.off('close', gone);
        socket.pause();
        resolve(first);
      };
      const take = (chunk: Buffer): void => {
        bytes = Buffer.concat([bytes, chunk]);
        const reading = this.serverNames.readingOf(bytes);
        if (reading.kind !== 'more') {
          settle({ bytes, reading });
        }
      };
      const gone = (): void => settle(null);
      socket.on('data', take);
      socket.once('end', gone);
      socket.once('close', gone);
      take(Buffer.alloc(0));
    });
  }

  // The client's first bytes carried to the host, then the rest — unless the server name they ask
  // for is not the tunnel's host, when the tunnel is closed, refused and told. A client gone first
  // ends it.
  private carry(
    session: EgressSession,
    target: ProxyTarget,
    tunnel: OpenTunnel,
    first: ClientFirstBytes | null,
  ): void {
    if (first === null) {
      tunnel.upstream.destroy();
      return;
    }
    const refusal = this.serverNames.refusalOf(first.reading, target.host);
    if (refusal !== null) {
      this.closeRefused(session, target, tunnel, refusal);
      return;
    }
    tunnel.upstream.write(first.bytes);
    pipeline(tunnel.socket, tunnel.upstream, () => tunnel.upstream.destroy());
  }

  // A tunnel already open refused: answered nothing — its `200` was sent —, closed both ways.
  private closeRefused(
    session: EgressSession,
    target: ProxyTarget,
    { socket, upstream }: OpenTunnel,
    refusal: DestinationRefusal,
  ): void {
    this.visit(session, target, refusal);
    this.tell(session, `${REFUSED_PREFIX}: ${target.host}:${target.port} — ${SERVER_NAME_REFUSED}`);
    socket.destroy();
    upstream.destroy();
  }

  // The addresses the session's names never reached resolve to, each waited for at most
  // UNREACHABLE_LOOKUP_MS; a pattern (`*.host`) names none.
  private async addressesOf(hosts: readonly string[]): Promise<ResolvedAddress[]> {
    const found = await Promise.all(
      hosts.filter((host) => !host.startsWith('*')).map((host) => this.addressesOfName(host)),
    );
    return found.flat();
  }

  private addressesOfName(host: string): Promise<ResolvedAddress[]> {
    const late = new Promise<ResolvedAddress[]>((resolve) => {
      setTimeout(() => resolve([]), UNREACHABLE_LOOKUP_MS).unref();
    });
    return Promise.race([
      this.upstream.resolveAll(host).catch((error: unknown) => this.noAddresses(error)),
      late,
    ]);
  }

  // A name the resolver does not answer has no address to refuse (lookupFailureSchema); any other
  // failure fails the session's proxy.
  private noAddresses(error: unknown): ResolvedAddress[] {
    lookupFailureSchema.parse(error);
    return [];
  }

  // GET http://host/path: sent on in origin form, its `Host` the URL's, the hop-by-hop headers dropped
  // both ways; the answer carried back, else `502`. node:http keeps the client's connection, and
  // every request on it comes here, checked on its own.
  private async relay(
    session: EgressSession,
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    const reply: ProxyReply = (status, text) => this.respond(response, status, text);
    const target = this.targets.requestOf(request.url ?? '');
    if (!target) {
      return reply(ANSWER_STATUS.malformed, MALFORMED_REQUEST);
    }
    const resolved = await this.admit(session, target, reply);
    if (!resolved) {
      return;
    }
    this.send(request, response, target, resolved);
  }

  private send(
    request: IncomingMessage,
    response: ServerResponse,
    target: HttpTarget,
    resolved: ResolvedAddress,
  ): void {
    const outgoing = this.upstream.request({
      address: resolved.address,
      port: target.port,
      method: request.method ?? 'GET',
      path: target.path,
      headers: this.targets.requestHeadersOf(request.rawHeaders, target.authority),
    });
    outgoing.once('response', (answer) => {
      response.writeHead(
        answer.statusCode ?? ANSWER_STATUS.unreachable,
        answer.statusMessage,
        this.targets.responseHeadersOf(answer.rawHeaders),
      );
      pipeline(answer, response, () => outgoing.destroy());
    });
    outgoing.on('error', (error) =>
      this.respond(
        response,
        ANSWER_STATUS.unreachable,
        `${target.host}:${target.port} could not be reached: ${error.message}`,
      ),
    );
    response.once('close', () => outgoing.destroy());
    request.pipe(outgoing);
  }

  // A request's destination checked and counted: refused by its name, then by the network's closure
  // (D202) — both before any lookup, so that a name a session chose never reaches a DNS server unless
  // it may be reached —, then resolved, then refused by its address — each refusal answered, the
  // closure's and the loopback's asked of the member first —, else the address to connect to.
  private async admit(
    session: EgressSession,
    target: ProxyTarget,
    reply: ProxyReply,
  ): Promise<ResolvedAddress | null> {
    const byName = this.rules.refusalOfHost({
      host: target.host,
      unreachableHosts: session.unreachableHosts,
    });
    if (byName) {
      this.refuse(session, target, byName, reply);
      return null;
    }
    const byReach = this.rules.refusalOfReach({
      host: target.host,
      port: target.port,
      allowed: session.allowedDestinations,
    });
    if (byReach && !(await this.askedOrRefused(session, target, byReach, reply))) {
      return null;
    }
    const resolved = await this.resolvedOrAnswered(session, target, reply);
    return (
      resolved &&
      this.admittedAddress(session, target, { resolved, justAllowed: byReach !== null, reply })
    );
  }

  // The address a host resolves to, or null once the client is answered that it could not be.
  private async resolvedOrAnswered(
    session: EgressSession,
    target: ProxyTarget,
    reply: ProxyReply,
  ): Promise<ResolvedAddress | null> {
    try {
      return await this.upstream.resolve(target.host);
    } catch (error: unknown) {
      this.visit(session, target, null);
      reply(
        ANSWER_STATUS.unreachable,
        `${target.host} could not be resolved: ${this.errors.messageOf(error)}`,
      );
      return null;
    }
  }

  // The address resolved, refused by its range unless a rule lifts it. A host its member has just
  // allowed is not asked again for its address: the answer lifts the loopback's refusal as a
  // destination of the Policy would, a link-local address's never.
  private async admittedAddress(
    session: EgressSession,
    target: ProxyTarget,
    { resolved, justAllowed, reply }: AddressAdmission,
  ): Promise<ResolvedAddress | null> {
    const lifting = justAllowed
      ? session.allowedDestinations.concat({ host: target.host, port: target.port })
      : session.allowedDestinations;
    const byAddress = this.rules.refusalOfAddress(resolved, {
      host: target.host,
      port: target.port,
      allowed: lifting,
      closedPorts: session.closedPorts,
      unreachable: session.unreachableAddresses,
    });
    if (byAddress && !(await this.askedOrRefused(session, target, byAddress, reply))) {
      return null;
    }
    this.visit(session, target, null);
    return resolved;
  }

  // A refusal its member may lift, asked of them while the request is held: whether they allowed it.
  // Another refused at once.
  private async askedOrRefused(
    session: EgressSession,
    target: ProxyTarget,
    refusal: DestinationRefusal,
    reply: ProxyReply,
  ): Promise<boolean> {
    const asked = {
      port: target.port,
      closedPorts: session.closedPorts,
      asks: session.asking.asks,
    };
    if (!this.rules.asks(refusal, asked)) {
      this.refuse(session, target, refusal, reply);
      return false;
    }
    const destination = `${target.host}:${target.port}`;
    const answer = await session.asking
      .ask(destination, AbortSignal.timeout(session.asking.holdMs))
      .catch((error: unknown) => ({ allowed: false, message: this.errors.messageOf(error) }));
    if (!answer.allowed) {
      const text = `${REFUSED_PREFIX}: ${destination} — ${answer.message}`;
      this.visit(session, target, refusal);
      this.tell(session, text);
      reply(ANSWER_STATUS.refused, text);
      return false;
    }
    return true;
  }

  private refuse(
    session: EgressSession,
    target: ProxyTarget,
    refusal: DestinationRefusal,
    reply: ProxyReply,
  ): void {
    this.visit(session, target, refusal);
    this.tell(
      session,
      `${REFUSED_PREFIX}: ${target.host}:${target.port} — ${REFUSAL_RULES[refusal]}`,
    );
    reply(ANSWER_STATUS.refused, `${REFUSED_PREFIX}: ${REFUSAL_RULES[refusal]}`);
  }

  private refuseSocks(session: EgressSession, socket: Duplex): void {
    this.tell(session, SOCKS_REFUSED);
    socket.destroy();
  }

  private visit(
    session: EgressSession,
    target: ProxyTarget,
    refused: DestinationRefusal | null,
  ): void {
    this.destinations.record(session.book, {
      host: target.host,
      port: target.port,
      at: new Date(),
      refused,
    });
  }

  // A line of the run's log, told once per session whatever how many times it happens.
  private tell(session: EgressSession, message: string): void {
    if (session.told.has(message)) {
      return;
    }
    session.told.add(message);
    session.onRefused(message);
  }

  // An answer written on a raw connection — a CONNECT's, or one node:http could not read — which is
  // then closed; a connection already gone is only ended.
  private answer(socket: Duplex, status: number, text: string): void {
    if (!socket.writable) {
      socket.destroy();
      return;
    }
    const body = Buffer.from(text, 'utf8');
    const head = `HTTP/1.1 ${status} ${STATUS_CODES[status]}\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: ${body.length}\r\nConnection: close\r\n\r\n`;
    socket.end(Buffer.concat([Buffer.from(head, 'latin1'), body]));
  }

  // An answer to a plain request, the connection closed after it; one whose answer had begun is cut.
  private respond(response: ServerResponse, status: number, text: string): void {
    if (response.headersSent) {
      response.destroy();
      return;
    }
    const body = Buffer.from(text, 'utf8');
    response
      .writeHead(status, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Length': body.length,
        Connection: 'close',
      })
      .end(body);
  }

  // A connection of the session, destroyed when its proxy closes; an error on it ends it, never the
  // Runner. A tunnel's or a request's connection to the host ends with it.
  private track(session: EgressSession, socket: Socket): void {
    session.sockets.add(socket);
    socket.on('error', () => socket.destroy());
    socket.once('close', () => session.sockets.delete(socket));
  }
}
