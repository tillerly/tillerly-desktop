import { Injectable } from '@nestjs/common';
import { BearerUtils } from '../../common/utils/bearer.utils';
import type { PlatformCaller } from '../platform.types';

// Who calls a platform's route, read from its Authorization header (D116): a bearer is the
// platform's token, which the local access policy admits from the server only; none is a sign-in, from
// the dashboard.
@Injectable()
export class PlatformCallerUtils {
  constructor(private readonly bearer: BearerUtils) {}

  callerOf(authorization: string | undefined): PlatformCaller {
    return this.bearer.tokenOf(authorization) === null ? 'signIn' : 'token';
  }
}
