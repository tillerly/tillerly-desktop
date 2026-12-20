import type { ClientRequest } from 'node:http';
import type { Socket } from 'node:net';
import type { ResolvedAddress, UpstreamRequest } from './egress.interface';

// What the proxy asks of the network: the address of a host, every address of a name it never
// reaches (refused beside it), a connection to an address (a tunnel), and a plain HTTP request to an
// address. The address checked is the one connected to, so that a name never resolves twice (no DNS
// rebinding).
export abstract class Upstream {
  abstract resolve(host: string): Promise<ResolvedAddress>;

  abstract resolveAll(host: string): Promise<ResolvedAddress[]>;

  abstract connect(address: string, port: number): Socket;

  abstract request(request: UpstreamRequest): ClientRequest;
}
