import { Injectable } from '@nestjs/common';
import { BearerUtils } from '../../common/utils/bearer.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { SignInCookie } from '../../config/config.interface';
import type { IdentityRequest } from '../../tenancy/tenancy.interface';
import type { SignInCredential } from '../sign-ins.interface';
import { SignInCookieUtils } from './sign-in-cookie.utils';

// The sign-in a request presents (D175): a browser's token in the sign-in's cookie, Tillerly
// Desktop's as `Authorization: Bearer`. One identity per request: a request carrying both presents
// none — the local access policy refuses it before (ONE_IDENTITY_PER_REQUEST), and this holds it again
// for whatever reaches the identity without that policy.
@Injectable()
export class SignInCredentialUtils {
  constructor(
    private readonly bearer: BearerUtils,
    private readonly cookies: SignInCookieUtils,
    private readonly optional: OptionalUtils,
  ) {}

  credentialOf(request: IdentityRequest, cookie: SignInCookie): SignInCredential | null {
    const presented = this.optional
      .listOf(this.bearer.tokenOf(request.authorization))
      .map((token): SignInCredential => ({ kind: 'desktop', token }))
      .concat(
        this.optional
          .listOf(this.cookies.tokenOf(request.cookie, cookie))
          .map((token): SignInCredential => ({ kind: 'browser', token })),
      );
    return this.optional.itemsWhen(presented.length === 1, presented)[0] ?? null;
  }
}
