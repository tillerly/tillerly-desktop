import { Injectable } from '@nestjs/common';
import { isIP } from 'node:net';
import {
  AUTHORITY,
  CONNECTION_HEADER,
  HOST_HEADER,
  HOST_NAME,
  HTTP_DEFAULT_PORT,
  REQUEST_DROPPED_HEADERS,
  RESPONSE_DROPPED_HEADERS,
  SOCKS_VERSIONS,
} from '../egress.constants';
import type { HttpTarget, ProxyTarget } from '../egress.interface';
import type { ClientRejection } from '../egress.types';
import { clientErrorSchema } from '../egress.validators';

// Where a request to the proxy goes, read from what node:http parsed of the bytes a confined command
// sent — which it never trusts: a host is a name or an address, a port a number of TCP's, the rest
// refused. And the headers sent on, either way, without the proxy's and the connection's.
@Injectable()
export class ProxyTargetUtils {
  // CONNECT host:port: a tunnel the proxy never opens.
  tunnelOf(authority: string): ProxyTarget | null {
    const parts = AUTHORITY.exec(authority);
    const host = parts ? this.hostOf(parts[1] ?? parts[2]) : null;
    const port = parts ? this.portOf(parts[3]) : null;
    return host && port ? { host, port } : null;
  }

  // A plain HTTP request in absolute form (`GET http://host/path`), sent on in origin form; any other
  // form — `https:`, a path alone — is no request to a proxy.
  requestOf(target: string): HttpTarget | null {
    const url = URL.canParse(target) ? new URL(target) : null;
    if (!url || url.protocol !== 'http:') {
      return null;
    }
    const host = this.hostOf(url.hostname.replace(/^\[(.*)\]$/, '$1'));
    const port = url.port === '' ? HTTP_DEFAULT_PORT : this.portOf(url.port);
    return host && port
      ? { host, port, path: `${url.pathname}${url.search}`, authority: url.host }
      : null;
  }

  // A host as the proxy compares and resolves it: lower case, with no trailing dot (`github.com.` is
  // `github.com`), an IPv6 address without its brackets; null when it is neither a name nor an address.
  hostOf(raw: string): string | null {
    const host = raw.toLowerCase().replace(/\.$/, '');
    return isIP(host) !== 0 || HOST_NAME.test(host) ? host : null;
  }

  // A request's headers as they are sent on: the hop-by-hop dropped, its `Host` the URL's authority.
  requestHeadersOf(raw: readonly string[], authority: string): string[] {
    return [HOST_HEADER, authority].concat(this.kept(raw, REQUEST_DROPPED_HEADERS));
  }

  // An answer's headers as they are sent back: the hop-by-hop dropped.
  responseHeadersOf(raw: readonly string[]): string[] {
    return this.kept(raw, RESPONSE_DROPPED_HEADERS);
  }

  // A connection node:http could not read: a SOCKS greeting by its first byte, else malformed.
  rejectionOf(error: Error): ClientRejection {
    const packet = clientErrorSchema.safeParse(error).data?.rawPacket;
    return packet !== undefined && SOCKS_VERSIONS.includes(packet[0]) ? 'socks' : 'malformed';
  }

  // node:http's raw headers (`[name, value, name, value…]`) without the names dropped, nor those
  // their `Connection` header names (`Connection: close, X-Hop`).
  private kept(raw: readonly string[], dropped: readonly string[]): string[] {
    const named = dropped.concat(this.connectionNamesOf(raw));
    return raw.flatMap((name, at) =>
      at % 2 === 0 && !named.includes(name.toLowerCase()) ? [name, raw[at + 1]] : [],
    );
  }

  private connectionNamesOf(raw: readonly string[]): string[] {
    return raw.flatMap((name, at) =>
      at % 2 === 0 && name.toLowerCase() === CONNECTION_HEADER
        ? raw[at + 1].split(',').map((token) => token.trim().toLowerCase())
        : [],
    );
  }

  private portOf(raw: string): number | null {
    const port = Number(raw);
    return Number.isInteger(port) && port >= 1 && port <= 65_535 ? port : null;
  }
}
