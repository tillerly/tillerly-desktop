#!/usr/bin/env node
// The API's service's program (D184, D200), bundled as desktop/api-service.js beside the main
// process: the application's binary runs it as Node — on Linux the AppImage given --api-service runs
// it as its child —, the parent of PostgreSQL and the API until its service stops it; its end the
// process's code (API_SERVICE_EXIT_CODES). Its lines go to the service's log, uncoloured.
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { RunnerConsoleLogger } from '../../common/runner-console.logger';
import { ErrorUtils } from '../../common/utils/error.utils';
import { API_SERVICE_EXIT_CODES } from './api-service.constants';
import { ApiSupervisorModule } from './api-supervisor.module';
import { ApiSupervisorService } from './api-supervisor.service';

const supervise = async (): Promise<void> => {
  const app = await NestFactory.createApplicationContext(ApiSupervisorModule, {
    logger: new RunnerConsoleLogger({ colors: false }),
  });
  app.enableShutdownHooks();
  const end = await app.get(ApiSupervisorService).runService();
  await app.close();
  process.exit(API_SERVICE_EXIT_CODES[end]);
};

supervise().catch((error: unknown) => {
  new Logger('ApiService').error(new ErrorUtils().messageOf(error));
  process.exit(1);
});
