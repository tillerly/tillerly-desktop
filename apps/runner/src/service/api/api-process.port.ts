import type { ChildEnd, ServiceChildSpec } from './api-service.interface';

// The API as its service runs it: its bundle run as Node by Electron's binary, a child of
// the service — another process, behind this port so that the start's state machine knows none of
// its signals.
export abstract class ApiProcess {
  // Started; returns once it takes connections on its port, or fails with what it said
  // (ApiStartFailed, api).
  abstract start(spec: ServiceChildSpec, port: number): Promise<void>;

  // Its end, once it ends; never, when it was not started.
  abstract ended(): Promise<ChildEnd>;

  // SIGTERM — the API closes as Nest closes —, awaited; nothing when it does not run.
  abstract stop(): Promise<void>;
}
