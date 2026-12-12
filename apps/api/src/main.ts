// The API's start: its HTTP edge set up, and the service listening on 127.0.0.1 (D106).
//
// `apps/api/.env` read, the application built with no body parser of Nest's, its configuration read
// once, `setUpEdge`, the shutdown hooks on, then `listen`: it serves no dashboard.
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { setUpEdge } from './common/edge';
import { APP_CONFIG } from './config/app-config';
import type { AppConfig } from './config/config.interface';
import { loadEnvironmentFile } from './config/paths';

const bootstrap = async (): Promise<void> => {
  // apps/api/.env first: TILLERLY_TOKEN_KEY (D95) and DATABASE_URL (D113) are read from it.
  loadEnvironmentFile();
  // bodyParser: false, the edge registers JSON only. forceCloseConnections: the dashboard polls
  // through Vite's keep-alive connection, which would otherwise keep a stopping process alive, and the
  // watch of npm run dev waits for it before restarting.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    forceCloseConnections: true,
  });
  // The configuration ConfigModule read, once: its secrets, on a person's machine, from the keychain
  // (D184) — never read a second time here.
  const config = app.get<AppConfig>(APP_CONFIG);
  setUpEdge(app, config);
  app.enableShutdownHooks();
  await app.listen(config.port, config.host);
  new Logger('Bootstrap').log(
    `API on http://${config.host}:${config.port} · data in ${config.dataDir}`,
  );
};

void bootstrap();
