import type { ApiServicePaths, ChildEnd } from './api-service.interface';

// PostgreSQL as the API's service runs it (D184): its own child, on its Unix socket only, started
// and stopped by the service — another process, behind this port so that the start's state machine
// knows none of its signals and files.
export abstract class PostgresServer {
  // Started on the cluster, its socket in the folder given; returns once it takes connections, or
  // fails with what it said (ApiStartFailed, postgres).
  abstract start(paths: ApiServicePaths, socketFolder: string): Promise<void>;

  // Its end, once it ends; never, when it was not started.
  abstract ended(): Promise<ChildEnd>;

  // A fast shutdown (SIGINT), awaited; nothing when it does not run.
  abstract stop(): Promise<void>;

  // A PostgreSQL of this cluster left running by a service killed before it could stop it, stopped:
  // the cluster is never copied nor started while one runs.
  abstract stopLeftover(paths: ApiServicePaths): Promise<void>;
}
