import type { NestExpressApplication } from '@nestjs/platform-express';
import { JSON_BODY_MAX_BYTES } from '@tillerly/runner/protocol/common/common.constants';
import {
  API_PREFIX,
  MCP_PATH,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { DESKTOP_RELEASES } from '../desktop-versions/desktop-versions.constants';
import { desktopVersionMiddleware } from '../desktop-versions/desktop-version.middleware';
import { localAccessPolicy } from './local-access';
import { localAccessMiddleware } from './local-access.middleware';
import { NullCharacterInterceptor } from './null-character.interceptor';
import { outsideRoutesMiddleware } from './outside-routes.middleware';
import { nullCharacterMiddleware } from './null-character.middleware';
import { NullCharacterUtils } from './utils/null-character.utils';
import type { EdgeSetup } from '../config/config.types';

// The HTTP edge, as main.ts sets it up and the integration tests with it: who sent a request, what
// may reach a route, the one body parser, the /api prefix.
export const setUpEdge = (app: NestExpressApplication, setup: EdgeSetup): void => {
  // The proxy in front (D93) is a peer on loopback: its X-Forwarded-For and X-Forwarded-Proto name the
  // client, which the rate limits count by. From any other peer, and without a public URL from any
  // peer at all, they are not read (AppConfig.trustProxy).
  app.set('trust proxy', setup.trustProxy);
  // First, before the routes: see local-access.ts.
  app.use(
    localAccessMiddleware(
      localAccessPolicy({
        apiPort: setup.port,
        dashboardDevPorts: setup.dashboardDevPorts,
        dashboardOrigins: setup.dashboardOrigins,
        signInCookie: setup.signInCookie.name,
      }),
    ),
  );
  // No header naming the framework the API is built on.
  app.disable('x-powered-by');
  // Then a path where the API has no route: see outside-routes.middleware.ts.
  app.use(outsideRoutesMiddleware());
  // Then a Tillerly Desktop under the minimum (D173): 426, on any route.
  app.use(desktopVersionMiddleware(DESKTOP_RELEASES, () => new Date()));
  // Then a null character in the target, which the database stores in no text, before any guard reads
  // the path: see null-character.middleware.ts.
  app.use(nullCharacterMiddleware());
  // No default parsers: Nest's include urlencoded, a body a page on another site can send.
  app.useBodyParser('json', { limit: JSON_BODY_MAX_BYTES });
  // A null character in the body, once the guards and the rate limits let the request in: see
  // null-character.interceptor.ts.
  app.useGlobalInterceptors(new NullCharacterInterceptor(new NullCharacterUtils()));
  app.setGlobalPrefix(API_PREFIX, { exclude: [MCP_PATH] });
};
