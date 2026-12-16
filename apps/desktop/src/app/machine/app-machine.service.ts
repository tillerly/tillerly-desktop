import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { BehaviorSubject, combineLatest, distinctUntilChanged, map, type Subscription } from 'rxjs';
import type { DesktopMachine } from '../../bridge/bridge.types';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import { AppViewService } from '../app-view.service';
import { AppMachineSettingsService } from './app-machine-settings.service';
import { DesktopMachineUtils } from './utils/desktop-machine.utils';

// The person's machine as the dashboard's window is told it (D206), built again from the application's
// view and the machine's settings at each change; one that says nothing new is not told.
@Injectable()
export class AppMachineService implements OnApplicationShutdown {
  readonly machine: BehaviorSubject<DesktopMachine>;
  private readonly subscription: Subscription;

  constructor(
    views: AppViewService,
    settings: AppMachineSettingsService,
    machines: DesktopMachineUtils,
    @Inject(RUNNER_CONFIG) config: RunnerConfig,
  ) {
    this.machine = new BehaviorSubject(
      machines.machineOf(views.current(), settings.settings.value, config.version),
    );
    this.subscription = combineLatest([views.view, settings.settings])
      .pipe(
        map(([view, read]) => machines.machineOf(view, read, config.version)),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      )
      .subscribe((machine) => this.machine.next(machine));
  }

  onApplicationShutdown(): void {
    this.subscription.unsubscribe();
  }
}
