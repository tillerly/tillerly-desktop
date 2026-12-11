import { HeadersUtils } from '../../common/utils/headers.utils';
import { LOCAL_ACCESS_RULES } from '../http.constants';
import { FakeRefusal } from '../http.errors';
import type { FakeRequest } from '../http.interface';

// What the API's local access policy holds (apps/api/src/common/local-access.ts), and the fake holds
// too, before any route runs: a real Runner may be paired to it, and a page of the person's browser
// must not drive it into a session. The first rule that does
// not hold refuses the request: a Host that is not the loopback's (DNS rebinding), a request another
// site made the browser send (`Sec-Fetch-Site`), a write's body that is not JSON.
export class LocalAccessUtils {
  constructor(private readonly headers: HeadersUtils) {}

  assertAdmitted(request: FakeRequest): void {
    const facts = {
      method: request.method,
      host: (this.headers.valueOf(request.headers, 'host') ?? '').toLowerCase(),
      fetchSite: this.headers.valueOf(request.headers, 'sec-fetch-site'),
      contentType: (this.headers.valueOf(request.headers, 'content-type') ?? '').split(';')[0],
    };
    const broken = LOCAL_ACCESS_RULES.find((rule) => !rule.holds(facts));
    if (broken !== undefined) {
      throw new FakeRefusal(broken.status, broken.code, broken.message);
    }
  }
}
