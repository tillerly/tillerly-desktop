import { type DynamicModule, Global, Module } from '@nestjs/common';
import type { RunnerStartOptions } from './config.interface';
import { loadRunnerConfig } from './runner-config';
import { RUNNER_CONFIG, RUNNER_START_OPTIONS } from './config.constants';

// The Runner's configuration, for every part of it: its folders and files (RUNNER_CONFIG, from the
// environment), and how its process was started (RUNNER_START_OPTIONS, from its arguments).
@Global()
@Module({
  providers: [{ provide: RUNNER_CONFIG, useFactory: loadRunnerConfig }],
  exports: [RUNNER_CONFIG],
})
export class RunnerConfigModule {
  // The Runner as it was started: the control plane it asks to be paired with, its machine's name.
  static startedWith(options: RunnerStartOptions): DynamicModule {
    return {
      module: RunnerConfigModule,
      providers: [{ provide: RUNNER_START_OPTIONS, useValue: options }],
      exports: [RUNNER_START_OPTIONS],
    };
  }
}
