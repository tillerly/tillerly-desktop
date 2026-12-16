import type { RunnerStatus } from '@tillerly/runner/protocol/control/control.types';
import type { ServiceReport } from '../../service/service.types';
import type { AppBusy } from '../runner-app.types';
import type { Repair, Standing } from './readiness.types';

// What says how this machine's Runner stands (ReadinessRulesUtils): whether the control plane is this
// machine's API and takes requests, whether the person is signed in, the Runner on its socket, and the
// command of the application under way.
export interface StandingFacts {
  here: boolean;
  apiReady: boolean;
  signedIn: boolean;
  status: RunnerStatus | null;
  busy: AppBusy | null;
}

// One rule of how the Runner stands: when it holds, the standing.
export interface StandingRule {
  holds: (facts: StandingFacts) => boolean;
  standing: Standing;
}

// What chooses a repair: the Runner's service and its pairing as read last, and this machine's API.
export interface RepairFacts {
  service: ServiceReport | null;
  controlPlane: string | null;
}

// One rule of the repair: when it holds, what is done.
export interface RepairRule {
  holds: (facts: RepairFacts) => boolean;
  repair: Repair;
}
