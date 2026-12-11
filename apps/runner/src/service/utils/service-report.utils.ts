import { Injectable } from '@nestjs/common';
import type { RunnerCredentials } from '../../control-plane/control-plane.types';
import { DATA_DIR_VARIABLE, LABEL_WIDTH, SERVICE_SAID, YES_NO } from '../service.constants';
import type { ReportFacts, ServiceState } from '../service.interface';
import type { ServiceReport } from '../service.types';

// What the commands of the service print (D157): facts, one per line. The service's variables
// by their names only — their values may be what the member keeps secret —, and its pairing by its
// control plane's URL, never its token.
@Injectable()
export class ServiceReportUtils {
  private readonly statuses: Readonly<
    Record<`${boolean}`, (state: ServiceState, credentials: RunnerCredentials | null) => string[]>
  > = {
    true: (state, credentials) => this.facts(state, credentials),
    false: (state) =>
      Array.of<string>(SERVICE_SAID.notInstalled).concat(this.formers[`${state.former}`]),
  };

  private readonly formers: Readonly<Record<`${boolean}`, string[]>> = {
    true: [SERVICE_SAID.former],
    false: [],
  };

  private readonly lingering: Readonly<Record<`${boolean | null}`, string[]>> = {
    true: [this.row('Lingering', SERVICE_SAID.lingeringOn)],
    false: [this.row('Lingering', SERVICE_SAID.lingeringOff)],
    null: [],
  };

  private readonly removals: Readonly<Record<`${boolean}`, string[]>> = {
    true: [SERVICE_SAID.removed],
    false: [SERVICE_SAID.absent],
  };

  // Whether it runs, by whether it starts at login: a service stopped until start says so (D157).
  private readonly running: Readonly<Record<`${boolean}`, (state: ServiceState) => string>> = {
    true: (state) => YES_NO[`${state.running}`],
    false: () => SERVICE_SAID.stoppedFact,
  };

  // What env says it did: restarted, or written only when the service is stopped until start.
  private readonly changes: Readonly<Record<`${boolean}`, string>> = {
    true: SERVICE_SAID.changed,
    false: SERVICE_SAID.changedStopped,
  };

  status(state: ServiceState, credentials: RunnerCredentials | null): string[] {
    return this.statuses[`${state.installed}`](state, credentials);
  }

  installed(state: ServiceState, credentials: RunnerCredentials | null): string[] {
    return Array.of<string>(SERVICE_SAID.installed).concat(this.facts(state, credentials));
  }

  started(state: ServiceState, credentials: RunnerCredentials | null): string[] {
    return Array.of<string>(SERVICE_SAID.started).concat(this.facts(state, credentials));
  }

  restarted(state: ServiceState, credentials: RunnerCredentials | null): string[] {
    return Array.of<string>(SERVICE_SAID.restarted).concat(this.facts(state, credentials));
  }

  changed(state: ServiceState, credentials: RunnerCredentials | null): string[] {
    return Array.of<string>(this.changes[`${state.enabled}`]).concat(
      this.facts(state, credentials),
    );
  }

  // status --json (D157): what the Runner app reads, the variables the member chose by their names.
  report(
    state: ServiceState,
    credentials: RunnerCredentials | null,
    pairing: ReportFacts,
  ): ServiceReport {
    return {
      installed: state.installed,
      enabled: state.enabled,
      running: state.running,
      logs: state.logs,
      dataDir: pairing.dataDir,
      variables: pairing.variables,
      paired: credentials !== null,
      controlPlane: credentials?.url ?? null,
      pairedAt: pairing.pairedAt,
    };
  }

  stopped(): string[] {
    return [SERVICE_SAID.stopped];
  }

  uninstalled(removed: boolean): string[] {
    return this.removals[`${removed}`];
  }

  private facts(state: ServiceState, credentials: RunnerCredentials | null): string[] {
    const paired = credentials ? `with ${credentials.url}` : SERVICE_SAID.notPaired;
    return [
      this.row('Service', state.file),
      this.row('Running', this.running[`${state.enabled}`](state)),
      this.row('Paired', paired),
      this.row('Data', state.environment[DATA_DIR_VARIABLE] ?? ''),
      this.row('Logs', state.logs),
      this.row('Variables', Object.keys(state.environment).sort().join(', ')),
    ].concat(this.lingering[`${state.lingering}`], this.formers[`${state.former}`]);
  }

  private row(label: string, value: string): string {
    return `${label.padEnd(LABEL_WIDTH)} ${value}`;
  }
}
