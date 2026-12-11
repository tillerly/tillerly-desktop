import {
  lookupPasswordLinkBodySchema,
  usePasswordLinkBodySchema,
} from '@tillerly/contracts/password-links/password-links.validators';
import {
  passwordResetBodySchema,
  usePasswordResetBodySchema,
} from '@tillerly/contracts/password-resets/password-resets.validators';
import { STATUS } from '../http/http.constants';
import { FakeRefusal } from '../http/http.errors';
import type { FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { SignInsService } from '../identity/sign-ins.service';
import { EXAMPLE_ONE_TIME_CODE } from '../people/people.constants';
import type { AcmeWorld } from '../world/acme-world';
import type { FakeUser } from '../world/world.interface';
import { PASSWORD_LINK_NOT_OPEN, PASSWORD_RESET_REFUSED } from './passwords.constants';
import type { PasswordsStore } from './passwords.store';

// A password chosen before any sign-in: by a password link an admin made, or by a reset's
// code "sent" to the email — the fake sends no mail: the code is EXAMPLE_ONE_TIME_CODE. Using either
// begins a sign-in.
export class PasswordsRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly world: AcmeWorld,
    private readonly passwords: PasswordsStore,
    private readonly signIns: SignInsService,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered(
        'POST /api/password-links/lookup',
        { caller: 'anyone', body: lookupPasswordLinkBodySchema, status: STATUS.ok },
        (call) => ({ email: this.linkUser(call.body.token).email }),
      ),
      this.define.empty(
        'POST /api/password-links/use',
        { caller: 'anyone', body: usePasswordLinkBodySchema },
        (call) => {
          const user = this.linkUser(call.body.token);
          this.passwords.closeLink(call.body.token);
          this.world.setPassword(user.id, call.body.password);
          this.signIns.beginOn(call, user.id);
        },
      ),
      // Whatever the email, 202 and nothing else: a reset is kept only for a person of that email.
      this.define.empty(
        'POST /api/password-resets',
        { caller: 'anyone', body: passwordResetBodySchema, status: STATUS.accepted },
        (call) => {
          const user = this.world.userByEmail(call.body.email);
          if (user !== undefined) this.passwords.askReset(user.email, EXAMPLE_ONE_TIME_CODE);
        },
      ),
      // 200 with no body, as the API answers it (@HttpCode(200), a void handler).
      this.define.empty(
        'POST /api/password-resets/use',
        { caller: 'anyone', body: usePasswordResetBodySchema, status: STATUS.ok },
        (call) => {
          const user = this.world.userByEmail(call.body.email);
          if (user === undefined || this.passwords.resetCode(user.email) !== call.body.code) {
            throw new FakeRefusal(
              STATUS.rejected,
              PASSWORD_RESET_REFUSED.code,
              PASSWORD_RESET_REFUSED.message,
            );
          }
          this.passwords.closeReset(user.email);
          this.world.setPassword(user.id, call.body.password);
          this.signIns.beginOn(call, user.id);
        },
      ),
    ];
  }

  private linkUser(token: string): FakeUser {
    const user = this.world.userById(this.passwords.linkUser(token) ?? '');
    if (user === undefined) {
      throw new FakeRefusal(
        STATUS.notFound,
        PASSWORD_LINK_NOT_OPEN.code,
        PASSWORD_LINK_NOT_OPEN.message,
      );
    }
    return user;
  }
}
