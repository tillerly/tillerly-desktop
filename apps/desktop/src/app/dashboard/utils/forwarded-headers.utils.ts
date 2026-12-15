import { Injectable } from '@nestjs/common';
import { BearerUtils } from '../../../common/utils/bearer.utils';
import { OptionalUtils } from '../../../common/utils/optional.utils';
import { DESKTOP_HEADERS } from '@tillerly/contracts/sign-ins/sign-ins.constants';
import {
  AUTHORIZATION_HEADER,
  FORWARDED_REQUEST_HEADERS,
  STRIPPED_ANSWER_HEADERS,
  TRAILING_SLASHES,
} from '../dashboard.constants';
import type { DesktopFacts } from '../dashboard.interface';

// The headers of a request the main process forwards to the control plane, and of its answer to the
// page (D180): of the page's, a few it may send — never a cookie, a bearer, an Origin or a
// header of the desktop's —, then the desktop's own; of the answer, all but the sign-in's token and a
// cookie, which the page never sees.
@Injectable()
export class ForwardedHeadersUtils {
  constructor(
    private readonly bearer: BearerUtils,
    private readonly optional: OptionalUtils,
  ) {}

  outgoing(incoming: Headers, facts: DesktopFacts): Headers {
    const kept = Array.from(incoming.entries()).filter(([name]) =>
      FORWARDED_REQUEST_HEADERS.has(name.toLowerCase()),
    );
    const desktop: [string, string][] = [[DESKTOP_HEADERS.client, facts.client]];
    return new Headers(
      kept.concat(
        desktop,
        this.optional
          .listOf(facts.deviceName)
          .map((name): [string, string] => [DESKTOP_HEADERS.deviceName, name]),
        this.optional
          .listOf(facts.token)
          .map((token): [string, string] => [AUTHORIZATION_HEADER, this.bearer.headerOf(token)]),
      ),
    );
  }

  answered(headers: Headers): Headers {
    return new Headers(
      Array.from(headers.entries()).filter(
        ([name]) => !STRIPPED_ANSWER_HEADERS.has(name.toLowerCase()),
      ),
    );
  }

  // A path as the API's router matches it (Express: blind to case, a trailing slash ignored), so that a
  // path refused to the page is refused in every spelling the API would take.
  routePathOf(pathname: string): string {
    return pathname.toLowerCase().replace(TRAILING_SLASHES, '');
  }

  // The sign-in's token an answer carries, if any.
  tokenOf(headers: Headers): string | null {
    return headers.get(DESKTOP_HEADERS.signInToken);
  }
}
