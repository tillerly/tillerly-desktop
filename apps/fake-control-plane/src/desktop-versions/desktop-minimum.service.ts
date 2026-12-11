import {
  DESKTOP_CLIENT_PREFIX,
  DESKTOP_HEADERS,
  DESKTOP_UPDATE_REQUIRED,
  DESKTOP_UPDATE_REQUIRED_STATUS,
} from '@tillerly/runner/protocol/desktop/desktop.constants';
import { desktopClientSchema } from '@tillerly/runner/protocol/desktop/desktop.validators';
import type { HeadersUtils } from '../common/utils/headers.utils';
import { FakeRefusal } from '../http/http.errors';
import type { FakeRequest } from '../http/http.interface';
import { MINIMUM_DETAIL, VERSION_DETAIL } from './desktop-versions.constants';

// A Tillerly Desktop under the minimum (D173): the API reads the minimum from its releases,
// none yet; the fake holds none either, until a test sets one (POST /_control/desktop-minimum), so
// that the update screen is proven against the fake. Under it, any request whose `Tillerly-Client`
// names an older version is refused 426 UPDATE_REQUIRED, the minimum beside, as the API refuses it.
export class DesktopMinimumService {
  private minimum: string | null = null;

  constructor(private readonly headers: HeadersUtils) {}

  set(minimum: string | null): void {
    this.minimum = minimum;
  }

  reset(): void {
    this.minimum = null;
  }

  assertSupported(request: FakeRequest): void {
    const read = desktopClientSchema.safeParse(
      this.headers.valueOf(request.headers, DESKTOP_HEADERS.client),
    );
    const minimum = this.minimum;
    if (!read.success || minimum === null) {
      return;
    }
    const version = read.data.slice(DESKTOP_CLIENT_PREFIX.length);
    if (this.compare(version, minimum) >= 0) {
      return;
    }
    throw new FakeRefusal(
      DESKTOP_UPDATE_REQUIRED_STATUS,
      DESKTOP_UPDATE_REQUIRED,
      `Tillerly Desktop ${version} is no longer supported: update it to ${minimum} or newer`,
      null,
      [
        { name: VERSION_DETAIL, value: version },
        { name: MINIMUM_DETAIL, value: minimum },
      ],
    );
  }

  // major.minor.patch by their numbers, what follows a - or a + left out, as the API reads them.
  private compare(a: string, b: string): number {
    const left = this.numbersOf(a);
    const right = this.numbersOf(b);
    return left.reduce(
      (order, part, index) => (order !== 0 ? order : part - (right[index] ?? 0)),
      0,
    );
  }

  private numbersOf(version: string): number[] {
    const core = version.split(/[-+]/)[0] ?? '';
    return [0, 1, 2].map((index) => Number(core.split('.')[index] ?? 0) || 0);
  }
}
