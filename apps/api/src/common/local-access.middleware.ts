import { Logger } from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { LocalAccessPolicy, RequestFacts } from './common.interface';
import { refusalOf } from './local-access';
import { DESKTOP_HEADERS } from '@tillerly/runner/protocol/desktop/desktop.constants';

const firstOf = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

const factsOf = (req: IncomingMessage, target = req.url ?? '/'): RequestFacts => ({
  method: req.method ?? 'GET',
  target,
  path: target.split('?')[0] ?? '/',
  host: req.headers.host,
  origin: req.headers.origin,
  contentType: req.headers['content-type'],
  fetchSite: firstOf(req.headers['sec-fetch-site']),
  authorization: req.headers.authorization,
  forwardedFor: firstOf(req.headers['x-forwarded-for']),
  client: firstOf(req.headers[DESKTOP_HEADERS.client]),
  cookie: req.headers.cookie,
});

// The local access policy at the door, before Nest handles a request: the request's facts read, a
// refusal answered in JSON with its code and logged, any other request passed on.
//
// Plain Node types, so that it runs under Express and under a bare http server in the tests.
export const localAccessMiddleware = (policy: LocalAccessPolicy) => {
  const logger = new Logger('LocalAccess');
  return (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    const facts = factsOf(req);
    const refusal = refusalOf(policy, facts);
    if (!refusal) {
      next();
      return;
    }
    logger.warn(`Refused ${facts.method} ${facts.path}: ${refusal.code}`);
    res.statusCode = refusal.status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ code: refusal.code, message: refusal.message }));
  };
};
