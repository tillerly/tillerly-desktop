import { Injectable, type CanActivate } from '@nestjs/common';
import { assertFound } from '../../common/assert';
import { LocalInstanceUtils } from '../../config/utils/local-instance.utils';
import { LocalSignInNotFound } from './local-sign-ins.errors';

// The local sign-in exists only on an API that has a local secret: on a hosted one it answers
// 404 LOCAL_SIGN_IN_NOT_FOUND before anything of the request is read — its body, its headers.
@Injectable()
export class LocalInstanceGuard implements CanActivate {
  constructor(private readonly instance: LocalInstanceUtils) {}

  canActivate(): boolean {
    assertFound(this.instance.secret(), () => new LocalSignInNotFound());
    return true;
  }
}
