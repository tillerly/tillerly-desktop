import type { IncomingMessage, ServerResponse } from 'node:http';
import { DESKTOP_HEADERS } from '../sign-ins/sign-ins.constants';
import {
  DESKTOP_UPDATE_REQUIRED,
  DESKTOP_UPDATE_REQUIRED_STATUS,
} from './desktop-versions.constants';
import type { UpdateRequiredAnswer } from './desktop-versions.types';
import type { DesktopRelease } from './desktop-versions.interface';
import { DesktopVersionsUtils } from './utils/desktop-versions.utils';

const firstOf = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

// A Tillerly Desktop under the minimum (D173), at the edge, after the local access policy and
// before any route: any request whose `Tillerly-Client` names a version older than the minimum at that
// moment is answered 426 UPDATE_REQUIRED with the minimum, which the dashboard turns into the update
// screen; every other request goes on. Plain Node types, so that it runs under Express and under
// a bare http server in the tests; the releases and the clock given, the API's own being
// DESKTOP_RELEASES and the time of the request.
export const desktopVersionMiddleware = (
  releases: readonly DesktopRelease[],
  clock: () => Date,
) => {
  const versions = new DesktopVersionsUtils();
  return (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    const version = versions.versionOf(firstOf(req.headers[DESKTOP_HEADERS.client]));
    const minimum = versions.minimumOf(releases, clock());
    if (version === null || minimum === null || !versions.isUnder(version, minimum)) {
      next();
      return;
    }
    const answer: UpdateRequiredAnswer = {
      code: DESKTOP_UPDATE_REQUIRED,
      message: `Tillerly Desktop ${version} is no longer supported: update it to ${minimum} or newer`,
      version,
      minimum,
    };
    res.statusCode = DESKTOP_UPDATE_REQUIRED_STATUS;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(answer));
  };
};
