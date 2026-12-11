import {
  changePasswordBodySchema,
  signInBodySchema,
} from '@tillerly/contracts/sign-ins/sign-ins.validators';
import { STATUS } from '../http/http.constants';
import { FakeRefusal } from '../http/http.errors';
import type { FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { AcmeWorld } from '../world/acme-world';
import { CURRENT_PASSWORD_WRONG } from './identity.constants';
import type { SignInsService } from './sign-ins.service';

// Signing in and out (D115), by the browser's cookie or the desktop's headers, and a person's
// change of their own password. Outside the table of answers: each answers 204.
export class SignInRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly signIns: SignInsService,
    private readonly world: AcmeWorld,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.empty('POST /api/sign-in', { caller: 'anyone', body: signInBodySchema }, (call) =>
        this.signIns.beginOn(
          call,
          this.signIns.userOfPassword(call.body.email, call.body.password).id,
        ),
      ),
      this.define.empty('DELETE /api/sign-in', { caller: 'person' }, (call) =>
        this.signIns.endOn(call),
      ),
      this.define.empty(
        'POST /api/me/password',
        { caller: 'person', body: changePasswordBodySchema },
        (call) => {
          const user = call.person().user;
          if (user.password !== call.body.current) {
            throw new FakeRefusal(
              STATUS.unauthenticated,
              CURRENT_PASSWORD_WRONG.code,
              CURRENT_PASSWORD_WRONG.message,
            );
          }
          this.world.setPassword(user.id, call.body.password);
        },
      ),
    ];
  }
}
