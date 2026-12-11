import type { ServiceState, ServiceUnit } from './service.interface';

// The system that starts the Runner at its member's login (D78): launchd on macOS, systemd --user
// on Linux. One per platform, chosen by ServiceManagers.
export abstract class ServiceManager {
  abstract readonly platform: NodeJS.Platform;

  // Writes the service's file, the user's only, and starts it; run again, it rewrites it and restarts
  // it, which stops its sessions as Ctrl+C does.
  abstract install(unit: ServiceUnit): Promise<void>;

  // Writes the service's file again and starts nothing: a service stopped until start stays stopped,
  // and starts with what was written (D157).
  abstract write(unit: ServiceUnit): Promise<void>;

  // Stops it and removes its file: whether there was one.
  abstract uninstall(): Promise<boolean>;

  // Has it start at every login again and starts it, if it does not run; returns once it runs, or once
  // it waited enough (D157).
  abstract start(): Promise<void>;

  // Stops it and keeps it stopped, at login too, until start: its file and the pairing kept. Its
  // sessions stop as Ctrl+C stops them.
  abstract stop(): Promise<void>;

  // Stops it and starts it again, enabled: its sessions stop as Ctrl+C stops them.
  abstract restart(): Promise<void>;

  // Stops the service installed under the Runner's former name (D124) and removes its file: whether
  // there was one. Its Runner would hold the same pairing as this one's.
  abstract retireFormer(): Promise<boolean>;

  abstract state(): Promise<ServiceState>;
}
