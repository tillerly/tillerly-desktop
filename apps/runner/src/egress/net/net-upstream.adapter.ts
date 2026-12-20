import { Injectable } from '@nestjs/common';
import { lookup } from 'node:dns/promises';
import { request, type ClientRequest } from 'node:http';
import { connect, type Socket } from 'node:net';
import type { ResolvedAddress, UpstreamRequest } from '../egress.interface';
import { Upstream } from '../upstream.port';

// The machine's network: its resolver (as every program of the machine resolves, its hosts file
// included), a TCP connection, and an HTTP request on a connection of its own (no agent: no
// connection shared between two requests the proxy checked apart), its `Host` the request's own.
@Injectable()
export class NetUpstream extends Upstream {
  async resolve(host: string): Promise<ResolvedAddress> {
    const { address, family } = await lookup(host, { verbatim: true });
    return { address, family };
  }

  async resolveAll(host: string): Promise<ResolvedAddress[]> {
    const found = await lookup(host, { all: true, verbatim: true });
    return found.map(({ address, family }) => ({ address, family }));
  }

  connect(address: string, port: number): Socket {
    return connect({ host: address, port });
  }

  request({ address, port, method, path, headers }: UpstreamRequest): ClientRequest {
    return request({ host: address, port, method, path, headers, agent: false, setHost: false });
  }
}
