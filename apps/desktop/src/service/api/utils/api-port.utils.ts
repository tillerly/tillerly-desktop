import { Injectable } from '@nestjs/common';
import { connect, createServer } from 'node:net';
import type { DomainError } from '../../../common/domain-error';
import { LOCAL_HOST } from '../../../config/config.constants';
import { START_SAID } from '../api-service.constants';
import { ApiStartFailed } from '../api-service.errors';
import type { Endpoint } from '../api-service.types';

// The API's port on this machine: a free one chosen at the first start, kept in
// endpoint.json as the API's URL on the loopback; whether it is still free at a later start; whether
// the API answers on it.
@Injectable()
export class ApiPortUtils {
  // A port the system gives to a listener on the loopback, closed at once.
  free(): Promise<number> {
    return new Promise((resolve, reject) => {
      const server = createServer();
      server.once('error', reject);
      server.listen(0, LOCAL_HOST, () => {
        const address = server.address();
        const port = typeof address === 'object' && address !== null ? address.port : 0;
        server.close(() => resolve(port));
      });
    });
  }

  // Whether a listener on the port is refused: another program holds it.
  taken(port: number): Promise<boolean> {
    return new Promise((resolve) => {
      const server = createServer();
      server.once('error', () => resolve(true));
      server.listen(port, LOCAL_HOST, () => server.close(() => resolve(false)));
    });
  }

  // The port kept, taken by another program at this start: the start fails — another port would
  // unpair the application's Runner, whose credentials name this one.
  async refusalOf(port: number): Promise<DomainError | null> {
    return (await this.taken(port)) ? new ApiStartFailed('api', START_SAID.portTaken(port)) : null;
  }

  // Whether something takes a connection on the port: the API, once it listens.
  answers(port: number): Promise<boolean> {
    return new Promise((resolve) => {
      const socket = connect(port, LOCAL_HOST);
      socket.once('connect', () => {
        socket.destroy();
        resolve(true);
      });
      socket.once('error', () => resolve(false));
    });
  }

  // The port kept by an earlier start, else a free one.
  async keptOr(kept: Endpoint | null): Promise<number> {
    return kept === null ? this.free() : this.portOf(kept);
  }

  // The API's URL on the port, and the version of the application starting it.
  endpointOf(port: number, version: string): Endpoint {
    return { url: `http://${LOCAL_HOST}:${port}`, version };
  }

  portOf(endpoint: Endpoint): number {
    return Number(new URL(endpoint.url).port);
  }
}
