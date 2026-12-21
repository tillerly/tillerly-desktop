import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  API_PREFIX,
  MCP_PATH,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { ROUTE_NOT_FOUND } from './common.constants';

// Where the API has routes: under /API_PREFIX, and /MCP_PATH itself.
const API_PATHS = new RegExp(`^/(?:${API_PREFIX}(?:/|$)|${MCP_PATH}$)`);

// A path where the API has no route answered at the door, in JSON as every refusal: Nest answers
// 404 ROUTE_NOT_FOUND only under the prefix it was given, and anywhere else Express would answer a page
// of its own ("Cannot GET /", in HTML). After the local access policy, which refuses a caller first.
//
// Plain Node types, as localAccessMiddleware's.
export const outsideRoutesMiddleware =
  () =>
  (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    const path = (req.url ?? '/').split('?')[0] ?? '/';
    if (API_PATHS.test(path)) {
      next();
      return;
    }
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ code: ROUTE_NOT_FOUND, message: `Cannot ${req.method} ${path}` }));
  };
