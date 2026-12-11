import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { SIGN_IN_TOUCH_MS } from '../sign-ins.constants';
import type { LiveSignIn } from '../sign-ins.interface';

// When a sign-in's use is written again (D115): at most once a minute, so that a request whose sign-in
// was used within the minute sends no write at all (D122) — every request of a page reads it.
@Injectable()
export class SignInUseUtils {
  constructor(private readonly optional: OptionalUtils) {}

  // The sign-in, when its last use at `at` is over a minute old; none otherwise.
  dueOf(live: LiveSignIn, at: Date): LiveSignIn[] {
    return this.optional.itemsWhen(at.getTime() - live.lastUsedAt.getTime() > SIGN_IN_TOUCH_MS, [
      live,
    ]);
  }
}
