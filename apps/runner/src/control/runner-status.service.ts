import { Inject, Injectable } from '@nestjs/common';
import { combineLatest, distinctUntilChanged, map, type Observable, startWith } from 'rxjs';
import { RUNNER_CONFIG, RUNNER_START_OPTIONS } from '../config/config.constants';
import type { RunnerConfig, RunnerStartOptions } from '../config/config.interface';
import { MachineConfirmationsService } from '../confirmations/machine-confirmations.service';
import { RunnerConnectionService } from '../connection/runner-connection.service';
import { RunnerPairingService } from '../control-plane/pairing/runner-pairing.service';
import { RunnerCredentialsUtils } from '../control-plane/utils/runner-credentials.utils';
import { RunningSessionsService } from '../ticket-tools/running-sessions.service';
import type { RunnerStatus } from '../protocol/control/control.types';
import { ControlStatusUtils } from './utils/control-status.utils';

// The Runner's state, as its Runner app reads it (D157): its connection, the pairing it asks
// for, the sessions it runs, the jobs waiting for its machine's confirmation and what it confirmed
// (D160), now and at each change. It reads them from the parts that hold them,
// which know nothing of it.
@Injectable()
export class RunnerStatusService {
  constructor(
    private readonly connection: RunnerConnectionService,
    private readonly pairing: RunnerPairingService,
    private readonly sessions: RunningSessionsService,
    private readonly credentials: RunnerCredentialsUtils,
    private readonly confirmations: MachineConfirmationsService,
    private readonly statuses: ControlStatusUtils,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    @Inject(RUNNER_START_OPTIONS) private readonly options: RunnerStartOptions,
  ) {}

  now(): RunnerStatus {
    return this.statuses.statusOf({
      connection: this.connection.state.value,
      asked: this.pairing.asked.value,
      sessions: this.sessions.list(),
      controlPlane: this.credentials.read()?.url ?? null,
      name: this.options.name,
      version: this.config.version,
      pid: process.pid,
      asking: this.confirmations.asking.value,
      confirmed: this.confirmations.confirmed(),
    });
  }

  // The state now, then each time it changes; a change that says nothing new is not told.
  changes(): Observable<RunnerStatus> {
    return combineLatest([
      this.connection.state,
      this.pairing.asked,
      this.sessions.changed.pipe(startWith(undefined)),
      this.confirmations.asking,
      this.confirmations.confirmedChanged.pipe(startWith(undefined)),
    ]).pipe(
      map(() => this.now()),
      distinctUntilChanged((before, after) => JSON.stringify(before) === JSON.stringify(after)),
    );
  }
}
