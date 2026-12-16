import { Injectable } from '@nestjs/common';
import type { ServiceReport } from '../../service/service.types';
import type { ServiceFollowRule } from '../runner-app.interface';

// Whether the application writes its service again at its start: installed, a service there, paired —
// one not paired would start and end, and its pairing installs it whole —, and not running — a running
// one keeps its sessions. Each row must hold; one rewrite, or none.
@Injectable()
export class ServiceFollowUtils {
  private readonly rules: readonly ServiceFollowRule[] = [
    { holds: (packaged) => packaged },
    { holds: (_packaged, report) => report.installed },
    { holds: (_packaged, report) => report.paired },
    { holds: (_packaged, report) => !report.running },
  ];

  // After Restart to update: the service runs the Runner of the version before,
  // the application's binary having changed under it — restarted once on the new one. Started from
  // the repository, the versions are the repository's: nothing restarts.
  restartsOf(packaged: boolean, runnerVersion: string, appVersion: string): ['restart'] | [] {
    const all: Readonly<Record<`${boolean}`, ['restart'] | []>> = { true: ['restart'], false: [] };
    return all[`${packaged && runnerVersion !== appVersion}`];
  }

  rewritesOf(packaged: boolean, report: ServiceReport): ['rewrite'] | [] {
    const all: Readonly<Record<`${boolean}`, ['rewrite'] | []>> = { true: ['rewrite'], false: [] };
    return all[`${this.rules.every((rule) => rule.holds(packaged, report))}`];
  }
}
