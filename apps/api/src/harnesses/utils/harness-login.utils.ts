import { Injectable } from '@nestjs/common';
import type { HarnessAuthMode } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import { CHECKED_WITH } from '../harnesses.constants';
import type { HarnessLoginFacts } from '../harnesses.interface';

// The login a person's Runner checks a harness with (D179): one check serves every tenant of
// theirs, so it reads the account's login unless every member of theirs set an API key — a member who
// set nothing logs in by the account, the default. A tenant on an API key is then ready once the CLI
// starts (HarnessReadinessUtils).
@Injectable()
export class HarnessLoginUtils {
  checkedWith({ logins, members }: HarnessLoginFacts): HarnessAuthMode {
    const everyByKey =
      logins.length > 0 && logins.length >= members && logins.every((login) => login === 'api_key');
    return CHECKED_WITH[`${everyByKey}`];
  }
}
