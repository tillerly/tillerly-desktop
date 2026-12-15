import { Global, Module } from '@nestjs/common';
import { loadRunnerConfig } from './runner-config';
import { RUNNER_CONFIG } from './config.constants';

// The application's configuration, for every part of it: its folder and the Runner's files it reads
// (RUNNER_CONFIG, from the environment).
@Global()
@Module({
  providers: [{ provide: RUNNER_CONFIG, useFactory: loadRunnerConfig }],
  exports: [RUNNER_CONFIG],
})
export class RunnerConfigModule {}
