import { Injectable } from '@nestjs/common';
import { LABEL_WIDTH, SERVICE_SAID, YES_NO } from '../../service.constants';
import type { ServiceState } from '../../service.interface';
import { API_SAID } from '../api-service.constants';
import type { ApiLastStartRow, ApiReportFacts } from '../api-service.interface';
import type { ApiServiceReport } from '../api-service.types';

// What the commands of the API's service print: facts, one per line — its file, whether it runs,
// its log, the API's URL, how its last start ended —; status --json one line for the application.
// Nothing secret: the service holds none.
@Injectable()
export class ApiReportUtils {
  private readonly statuses: Readonly<Record<`${boolean}`, (facts: ApiReportFacts) => string[]>> = {
    true: (facts) => this.facts(facts),
    false: () => [API_SAID.notInstalled],
  };

  private readonly removals: Readonly<Record<`${boolean}`, string[]>> = {
    true: [API_SAID.removed],
    false: [API_SAID.absent],
  };

  // Whether it runs, by whether it starts at login: a service stopped until start says no.
  private readonly running: Readonly<Record<`${boolean}`, (state: ServiceState) => string>> = {
    true: (state) => YES_NO[`${state.running}`],
    false: () => SERVICE_SAID.no,
  };

  // How the last start ended, the first row that holds: what failed and why, what it waits for, or
  // started.
  private readonly lastStarts: readonly ApiLastStartRow[] = [
    {
      holds: (facts) => facts.failure !== null,
      says: (facts) => `failed (${facts.failure?.kind ?? ''}): ${facts.failure?.firstLine ?? ''}`,
    },
    {
      holds: (facts) => facts.waiting !== null,
      says: (facts) => `${API_SAID.waitingKeychain}: ${facts.waiting?.firstLine ?? ''}`,
    },
    { holds: () => true, says: () => API_SAID.lastStartOk },
  ];

  status(facts: ApiReportFacts): string[] {
    return this.statuses[`${facts.state.installed}`](facts);
  }

  installed(facts: ApiReportFacts): string[] {
    return Array.of<string>(API_SAID.installed).concat(this.facts(facts));
  }

  started(facts: ApiReportFacts): string[] {
    return Array.of<string>(API_SAID.started).concat(this.facts(facts));
  }

  restarted(facts: ApiReportFacts): string[] {
    return Array.of<string>(API_SAID.restarted).concat(this.facts(facts));
  }

  stopped(): string[] {
    return [API_SAID.stopped];
  }

  uninstalled(removed: boolean): string[] {
    return this.removals[`${removed}`];
  }

  report(facts: ApiReportFacts): ApiServiceReport {
    return {
      installed: facts.state.installed,
      enabled: facts.state.enabled,
      running: facts.state.running,
      logs: facts.state.logs,
      url: facts.endpoint?.url ?? null,
      version: facts.endpoint?.version ?? null,
      failure: facts.failure,
      waiting: facts.waiting,
    };
  }

  private facts(facts: ApiReportFacts): string[] {
    return [
      this.row('Service', facts.state.file),
      this.row('Running', this.running[`${facts.state.enabled}`](facts.state)),
      this.row('URL', facts.endpoint?.url ?? API_SAID.noUrl),
      this.row('Logs', facts.state.logs),
      this.row('Last start', this.lastStartOf(facts)),
    ];
  }

  private lastStartOf(facts: ApiReportFacts): string {
    return this.lastStarts.find((row) => row.holds(facts))?.says(facts) ?? API_SAID.lastStartOk;
  }

  private row(label: string, value: string): string {
    return `${label.padEnd(LABEL_WIDTH)} ${value}`;
  }
}
